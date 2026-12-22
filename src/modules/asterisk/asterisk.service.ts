import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Like, In } from 'typeorm';
import * as net from 'net';
import { NotificationGateway } from '../core/gateway/notification.gateway';
import { Lead } from '../core/leads/entities';
import { CallRecordService } from './call-record.service';
import { findContactUri, isCompleteAorOutput } from './contact-target';
import {
  assertAmiCommandShape,
  assertAmiIdentifier,
  assertAmiText,
  maskAsteriskSecrets,
} from './ami-security';
import {
  CallType,
  CallStatus,
} from '../core/shared/entities/call-record.entity';

export interface AmiResponse {
  success: boolean;
  data: string;
  actionId?: string;
  error?: string;
  code?: string;
}

/** Browser tab's SIP contact is not registered on its AOR (stale tab / reconnecting). */
export const CONTACT_NOT_REGISTERED = 'CONTACT_NOT_REGISTERED';

/** Upper bound for operatorN endpoints read from SIP_OPERATOR{N}_PASS env vars. */
const MAX_OPERATOR_EXTENSIONS = 50;

export interface EndpointStatus {
  name: string;
  status: string;
  contact?: string;
  aor?: string;
}

export interface TrunkConfig {
  providerIp: string;
  providerPort: number;
  asteriskIp: string;
  asteriskPort: number;
  transport: string;
  codecs: string[];
  trunkName: string;
  contextInbound: string;
}

interface ExtensionConfig {
  name: string;
  username: string;
  password: string;
  callerid: string;
  codecs: string[];
  maxContacts: number;
}

export interface LogEntry {
  ts: string;
  level: 'INFO' | 'WARN' | 'ERROR' | 'AMI' | 'EVENT' | 'ORIG' | 'DEBUG';
  msg: string;
  detail?: string;
}

@Injectable()
export class AsteriskService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AsteriskService.name);
  private socket: net.Socket | null = null;
  private isConnected = false;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private keepAliveTimer: NodeJS.Timeout | null = null;

  private readonly host: string;
  private readonly port: number;
  private readonly username: string;
  private readonly password: string;
  private readonly sipPort: number;
  private discoveredTrunkName = 'uztelecom'; // PJSIP endpoint name (not registration name)
  private webrtcDeployAttempted = false; // prevent infinite restart loop

  // log ring buffer
  private readonly LOG_BUFFER_SIZE = 500;
  private logBuffer: LogEntry[] = [];

  // ami command queue (mutex)
  private commandQueue: Array<{
    command: string;
    waitMs: number;
    resolve: (value: string) => void;
    reject: (reason: Error) => void;
  }> = [];
  private isProcessingCommand = false;

  // preflight cache
  private preflightCache = new Map<
    string,
    { valid: boolean; checkedAt: number }
  >();
  private static readonly PREFLIGHT_CACHE_TTL = 5 * 60 * 1000; // 5 minutes

  // PeerStatus debounce — prevent rapid Unreachable↔Reachable bouncing
  private peerDebounceTimers = new Map<string, NodeJS.Timeout>();
  private static readonly PEER_DEBOUNCE_MS = 5000; // 5 seconds

  // incoming call tracking
  private incomingCallMap = new Map<
    string,
    {
      recordId: string;
      callerNumber: string;
      startTime: number;
      recordFile?: string;
    }
  >();

  /** Track outgoing WebRTC calls: channel → { recordId, recordFile, operatorExt } */
  private outgoingCallMap = new Map<
    string,
    {
      recordId: string;
      startTime: number;
      recordFile?: string;
      operatorExt?: string;
    }
  >();
  private static readonly OUTGOING_CALL_TTL = 5 * 60 * 1000; // 5 minutes
  private outgoingCallCleanupInterval?: NodeJS.Timeout;

  private preflightCacheCleanupInterval?: NodeJS.Timeout;

  private readonly enabled: boolean;

  constructor(
    private configService: ConfigService,
    @Inject(forwardRef(() => NotificationGateway))
    private notificationGateway: NotificationGateway,
    @InjectRepository(Lead)
    private readonly leadRepo: Repository<Lead>,
    @Inject(forwardRef(() => CallRecordService))
    private readonly callRecordService: CallRecordService,
  ) {
    this.enabled =
      (
        this.configService.get<string>('ASTERISK_ENABLED', 'true') || 'true'
      ).toLowerCase() !== 'false';
    this.host = this.configService.get('ASTERISK_HOST', '');
    this.port = parseInt(
      this.configService.get('ASTERISK_AMI_PORT', '5038'),
      10,
    );
    this.username = this.configService.get('ASTERISK_AMI_USER', '');
    this.password = this.configService.get('ASTERISK_AMI_PASS', '');
    this.sipPort = parseInt(
      this.configService.get('ASTERISK_SIP_PORT', '5060'),
      10,
    );
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  addLog(level: LogEntry['level'], msg: string, detail?: string) {
    const entry: LogEntry = {
      ts: new Date().toISOString(),
      level,
      msg,
      detail: detail?.substring(0, 2000),
    };
    this.logBuffer.push(entry);
    if (this.logBuffer.length > this.LOG_BUFFER_SIZE) {
      this.logBuffer.shift();
    }
    // Also log to NestJS logger
    if (level === 'ERROR') this.logger.error(`[${level}] ${msg}`);
    else if (level === 'WARN') this.logger.warn(`[${level}] ${msg}`);
    else this.logger.log(`[${level}] ${msg}`);
  }

  getLogs(count = 200): LogEntry[] {
    return this.logBuffer.slice(-count);
  }

  clearLogs() {
    this.logBuffer = [];
  }

  private incomingCallMapCleanupTimer: NodeJS.Timeout | null = null;

  async onModuleInit() {
    // circular dep resolution
    this.notificationGateway.setAsteriskService(this);

    if (!this.enabled) {
      this.addLog(
        'INFO',
        'Asterisk AMI disabled (ASTERISK_ENABLED=false) — skipping AMI connection',
      );
      return;
    }

    this.addLog('INFO', 'Initializing Asterisk AMI connection...');
    await this.connect();

    // resync after delay
    setTimeout(() => {
      this.resyncQueueAfterReconnect();
    }, 5000);

    // cleanup stale entries every 5min — only remove entries older than 3 hours
    // (calls can last 1+ hours; previous 5-min TTL was destroying active call tracking)
    this.incomingCallMapCleanupTimer = setInterval(
      () => {
        const now = Date.now();
        const TTL = 3 * 60 * 60 * 1000; // 3 hours
        let cleaned = 0;
        for (const [key, val] of this.incomingCallMap) {
          if (now - val.startTime > TTL) {
            this.incomingCallMap.delete(key);
            cleaned++;
          }
        }
        if (cleaned > 0) {
          this.addLog(
            'DEBUG',
            `incomingCallMap cleanup: removed ${cleaned} stale entries (TTL 3h)`,
          );
        }
      },
      5 * 60 * 1000,
    );

    // BUG-01: TTL cleanup for outgoingCallMap (5 min TTL)
    this.outgoingCallCleanupInterval = setInterval(() => {
      const now = Date.now();
      const TTL = AsteriskService.OUTGOING_CALL_TTL;
      let cleaned = 0;
      for (const [key, val] of this.outgoingCallMap) {
        if (now - val.startTime > TTL) {
          this.outgoingCallMap.delete(key);
          cleaned++;
        }
      }
      if (cleaned > 0) {
        this.addLog('DEBUG', `outgoingCallMap cleanup: removed ${cleaned} stale entries`);
      }
    }, 5 * 60 * 1000);

    // BUG-01: TTL cleanup for preflightCache (5 min TTL)
    this.preflightCacheCleanupInterval = setInterval(() => {
      const now = Date.now();
      const TTL = AsteriskService.PREFLIGHT_CACHE_TTL;
      let cleaned = 0;
      for (const [key, val] of this.preflightCache) {
        if (now - val.checkedAt > TTL) {
          this.preflightCache.delete(key);
          cleaned++;
        }
      }
      if (cleaned > 0) {
        this.addLog('DEBUG', `preflightCache cleanup: removed ${cleaned} stale entries`);
      }
    }, 5 * 60 * 1000);
  }

  onModuleDestroy() {
    if (this.incomingCallMapCleanupTimer) {
      clearInterval(this.incomingCallMapCleanupTimer);
      this.incomingCallMapCleanupTimer = null;
    }
    // BUG-01: Clear outgoingCallMap and preflightCache cleanup intervals
    if (this.outgoingCallCleanupInterval) {
      clearInterval(this.outgoingCallCleanupInterval);
      this.outgoingCallCleanupInterval = undefined;
    }
    if (this.preflightCacheCleanupInterval) {
      clearInterval(this.preflightCacheCleanupInterval);
      this.preflightCacheCleanupInterval = undefined;
    }
    // Clear all peer debounce timers
    for (const timer of this.peerDebounceTimers.values()) {
      clearTimeout(timer);
    }
    this.peerDebounceTimers.clear();
    this.disconnect();
  }

  // ami connection

  private async connect(skipAutoDeploy = false): Promise<boolean> {
    if (!this.enabled) {
      return false;
    }
    assertAmiText('AMI username', this.username, 128);
    assertAmiText('AMI password', this.password, 256);
    return new Promise((resolve) => {
      try {
        if (this.socket) {
          this.socket.removeAllListeners();
          this.socket.destroy();
          this.socket = null;
        }

        this.socket = new net.Socket();
        this.socket.setKeepAlive(true, 30000);

        const connectTimeout = setTimeout(() => {
          this.addLog('WARN', 'AMI connection timeout (TCP handshake)');
          this.socket?.destroy();
          resolve(false);
        }, 10000);

        this.socket.connect(this.port, this.host, () => {
          this.addLog(
            'INFO',
            `TCP connected to AMI at ${this.host}:${this.port}`,
          );
        });

        let loginDone = false;
        let resolved = false;
        let dataBuffer = '';

        this.socket.on('data', (data) => {
          const chunk = data.toString();

          // Login handshake - only accumulate buffer before login is done
          if (!loginDone) {
            dataBuffer += chunk;
            if (dataBuffer.includes('Asterisk Call Manager')) {
              this.socket!.write(
                `Action: Login\r\nUsername: ${this.username}\r\nSecret: ${this.password}\r\n\r\n`,
              );
              loginDone = true;
              this.addLog('AMI', 'Login command sent');
            }
          }

          if (!resolved && dataBuffer.includes('Authentication accepted')) {
            clearTimeout(connectTimeout);
            this.isConnected = true;
            resolved = true;
            // BUG-01: Clear dataBuffer after login to prevent memory leak
            dataBuffer = '';
            this.addLog('INFO', 'AMI authentication successful');
            this.startKeepAlive();
            if (!skipAutoDeploy) {
              this.autoDeployDialplan().then(() => {
                if (!this.webrtcDeployAttempted) {
                  // Fire-and-forget: don't block server startup
                  setTimeout(() => this.autoDeployWebRTC(), 10000);
                }
              });
            }
            resolve(true);
          }

          if (!resolved && dataBuffer.includes('Authentication failed')) {
            clearTimeout(connectTimeout);
            resolved = true;
            this.addLog('ERROR', 'AMI authentication failed');
            resolve(false);
          }

          // After login, parse events directly from chunk (don't accumulate dataBuffer)
          if (resolved) {
            this.parseAmiEvents(chunk);
          }
        });

        this.socket.on('error', (err) => {
          clearTimeout(connectTimeout);
          this.addLog('ERROR', `AMI connection error: ${err.message}`);
          this.isConnected = false;
          this.stopKeepAlive();
          if (!resolved) {
            resolved = true;
            resolve(false);
          }
          this.scheduleReconnect();
        });

        this.socket.on('close', () => {
          clearTimeout(connectTimeout);
          this.addLog('WARN', 'AMI socket closed');
          this.isConnected = false;
          this.stopKeepAlive();
          if (!resolved) {
            resolved = true;
            resolve(false);
          }
          this.scheduleReconnect();
        });
      } catch (err) {
        this.addLog('ERROR', `AMI connect exception: ${err}`);
        resolve(false);
      }
    });
  }

  /**
   * Parse AMI events from data stream for real-time logging.
   * This captures channel events (Newchannel, Hangup, DialBegin, OriginateResponse, etc.)
   */
  private eventBuffer = '';

  private parseAmiEvents(chunk: string) {
    this.eventBuffer += chunk;

    // Prevent buffer overflow - cap at 64KB
    if (this.eventBuffer.length > 65536) {
      const lastBreak = this.eventBuffer.lastIndexOf('\r\n\r\n');
      if (lastBreak > 0) {
        this.eventBuffer = this.eventBuffer.substring(lastBreak);
      } else {
        this.eventBuffer = this.eventBuffer.substring(
          this.eventBuffer.length - 8192,
        );
      }
    }

    // AMI messages are separated by \r\n\r\n
    const parts = this.eventBuffer.split('\r\n\r\n');
    this.eventBuffer = parts.pop() || ''; // Last incomplete part stays in buffer

    for (const part of parts) {
      const trimmed = part.trim();
      if (!trimmed) continue;

      // Parse key-value fields
      const fields: Record<string, string> = {};
      for (const line of trimmed.split('\r\n')) {
        const idx = line.indexOf(':');
        if (idx > 0) {
          fields[line.substring(0, idx).trim()] = line
            .substring(idx + 1)
            .trim();
        }
      }

      const event = fields['Event'];
      if (!event) continue; // Not an event (response, etc.)

      // Skip noisy events
      if (
        [
          'RTCPSent',
          'RTCPReceived',
          'Cdr',
          'CEL',
          'VarSet',
          'TestEvent',
          'ChallengeSent',
          'SuccessfulAuth',
          'InvalidAccountID',
          'Newexten',
          'NewConnectedLine',
          'BridgeCreate',
          'BridgeDestroy',
          'QueueMemberStatus',
          'MusicOnHoldStart',
          'MusicOnHoldStop',
          'QueueCallerJoin',
          'QueueCallerLeave',
          'AgentCalled',
          'AgentRingNoAnswer',
        ].includes(event)
      ) {
        // Only log VarSet for our custom variables
        if (
          event === 'VarSet' &&
          fields['Variable'] &&
          [
            'TRUNK',
            'LEAD_ID',
            'RECORD_FILE',
            'DIALSTATUS',
            'TRUNK_TO_USE',
          ].includes(fields['Variable'])
        ) {
          this.addLog(
            'DEBUG',
            `\u{1F4CB} ${fields['Variable']}=${fields['Value']} on ${fields['Channel']?.substring(0, 30)}`,
          );

          // Capture RECORD_FILE to link recording path to calls
          if (fields['Variable'] === 'RECORD_FILE' && fields['Value']) {
            const chan = (fields['Channel'] || '').split(';')[0];
            // Check incoming calls
            const tracked = this.incomingCallMap.get(chan);
            if (tracked) {
              tracked.recordFile = fields['Value'];
              this.addLog(
                'DEBUG',
                `Recording path linked to incoming call ${tracked.recordId}: ${fields['Value']}`,
              );
            }
            // Check outgoing calls
            const outTracked = this.outgoingCallMap.get(chan);
            if (outTracked) {
              outTracked.recordFile = fields['Value'];
              this.addLog(
                'DEBUG',
                `Recording path linked to outgoing call ${outTracked.recordId}: ${fields['Value']}`,
              );
            }
          }
        }
        continue;
      }
      if (fields['ActionID']?.startsWith('keepalive-')) continue;

      // Log important events
      switch (event) {
        case 'OriginateResponse':
          this.addLog(
            'ORIG',
            `СЂСџвЂњС› OriginateResponse: ${fields['Response']} | Reason=${fields['Reason']} | Channel=${fields['Channel']} | Exten=${fields['Exten']} | Context=${fields['Context']}`,
            trimmed.substring(0, 500),
          );
          break;
        case 'Newchannel':
          this.addLog(
            'EVENT',
            `СЂСџвЂќВµ Newchannel: ${fields['Channel']} | State=${fields['ChannelStateDesc']} | CallerID=${fields['CallerIDNum']} РІвЂ вЂ™ Exten=${fields['Exten']} | Context=${fields['Context']}`,
          );
          // Track outgoing operator channels for recording path
          if (
            fields['Context'] === 'from-internal' &&
            /^operator\d+$/i.test(fields['CallerIDNum'] || '')
          ) {
            const chan = (fields['Channel'] || '').split(';')[0];
            // Find the most recent outgoing call record for this operator
            // so we can link recording path reliably (even with concurrent calls)
            const operatorExt = fields['CallerIDNum'] || '';
            let outRecordId = '';
            this.findOnlineCrmOperatorByExt(operatorExt)
              .then(async (user) => {
                if (user?.id) {
                  const recent =
                    await this.callRecordService.findLatestOutgoingByOperator(
                      user.id,
                    );
                  if (recent) {
                    const entry = this.outgoingCallMap.get(chan);
                    if (entry) entry.recordId = recent.id;
                  }
                }
              })
              .catch(() => {});
            this.outgoingCallMap.set(chan, {
              recordId: outRecordId,
              startTime: Date.now(),
              operatorExt,
            });
          }
          // Detect incoming calls from SIP trunk
          // Guard: skip phantom events from outgoing trunk channels
          if (fields['Context'] === 'from-trunk' && fields['CallerIDNum']) {
            const cid = fields['CallerIDNum'];
            const chan = fields['Channel'] || '';
            const exten = fields['Exten'] || '';
            // Get the trunk registration username to filter outbound legs
            const trunkUser = this.configService.get('SIP_TRUNK_USERNAME', '');
            const isPhantom =
              cid === '<unknown>' ||
              cid.toLowerCase() === 'unknown' ||
              cid.toLowerCase() === 'anonymous' ||
              cid === 'unavailable' ||
              /^operator\d+$/i.test(cid) ||
              cid.replace(/[^0-9]/g, '').length < 4;
            // Skip outgoing trunk channels: CallerID matches our trunk username
            // AND exten is an external number (outbound Dial() leg).
            // NOTE: ChannelStateDesc='Down' is normal for ALL Newchannel events,
            // so we must NOT use it as the sole indicator of outbound.
            const isOutboundLeg =
              Boolean(trunkUser) &&
              cid === trunkUser &&
              exten.length >= 9 &&
              /^\d+$/.test(exten);
            if (!isPhantom && !isOutboundLeg) {
              this.handleIncomingCallEvent(cid, chan);
            } else {
              this.addLog(
                'DEBUG',
                `Skipping phantom/outbound incoming: CallerID=${cid} Channel=${chan} Exten=${exten}`,
              );
            }
          }
          break;
        case 'Hangup':
          this.addLog(
            'EVENT',
            `Hangup: ${fields['Channel']} | Cause=${fields['Cause']} (${fields['Cause-txt']}) | CallerID=${fields['CallerIDNum']}`,
          );
          // Update incoming call record on hangup
          this.handleHangupEvent(
            fields['Channel'] || '',
            fields['Cause'] || '',
            fields['Cause-txt'] || '',
          );
          break;
        case 'AgentConnect':
          this.addLog(
            'EVENT',
            `AgentConnect: ${fields['Channel']} -> ${fields['MemberName']} | Queue=${fields['Queue']}`,
          );
          this.handleAgentConnectEvent(
            fields['Channel'] || '',
            fields['MemberName'] || '',
          );
          break;
        case 'DialBegin':
          this.addLog(
            'EVENT',
            `СЂСџвЂњР† DialBegin: ${fields['Channel']} РІвЂ вЂ™ ${fields['DestChannel']} | ${fields['CallerIDNum']} РІвЂ вЂ™ ${fields['DestCallerIDNum']}`,
          );
          // Assign operatorId to incoming call record when routed to operator
          this.handleDialBeginOperatorAssign(
            fields['Channel'],
            fields['DestChannel'],
          );
          break;
        case 'DialEnd':
          this.addLog(
            'EVENT',
            `СЂСџвЂњВ± DialEnd: ${fields['Channel']} РІвЂ вЂ™ ${fields['DestChannel']} | Status=${fields['DialStatus']}`,
          );
          if (fields['DialStatus'] === 'ANSWER') {
            this.handleOutgoingAnswered(
              fields['Channel'],
              fields['DestChannel'],
            );
          }
          break;
        case 'BridgeEnter':
          this.addLog('EVENT', `СЂСџвЂќвЂ” BridgeEnter: ${fields['Channel']}`);
          break;
        case 'Newstate':
          this.addLog(
            'EVENT',
            `СЂСџвЂњвЂ№ Newstate: ${fields['Channel']} РІвЂ вЂ™ ${fields['ChannelStateDesc']} (${fields['CallerIDNum']})`,
          );
          break;
        case 'SoftHangupRequest':
          this.addLog(
            'EVENT',
            `РІС™В РїС‘РЏ SoftHangup: ${fields['Channel']} | Cause=${fields['Cause']}`,
          );
          break;
        case 'PeerStatus': {
          const peer = fields['Peer'] || '';
          const peerStatus = fields['PeerStatus'] || '';
          this.addLog('EVENT', `PeerStatus: ${peer} = ${peerStatus}`);
          // Debounced auto queue management — prevents rapid Unreachable↔Reachable bounce
          if (peer.startsWith('PJSIP/operator')) {
            const ext = peer.replace('PJSIP/', '');
            // Cancel any pending debounce for this extension
            const existingTimer = this.peerDebounceTimers.get(ext);
            if (existingTimer) clearTimeout(existingTimer);

            const timer = setTimeout(() => {
              this.peerDebounceTimers.delete(ext);
              if (peerStatus === 'Reachable') {
                // Online operators only — never a ROP/CEO found by the DB fallback
                this.findOnlineOperatorByExt(ext)
                  .then((user) => {
                    if (user) {
                      const memberName =
                        user.fullName || `${user.firstName} ${user.lastName}`;
                      this.addToQueue(ext, memberName)
                        .then(() => {
                          this.addLog(
                            'INFO',
                            `Auto queue: ${ext} (${memberName}) added — SIP Reachable + CRM online`,
                          );
                        })
                        .catch(() => {});
                    }
                  })
                  .catch(() => {});
              } else if (peerStatus === 'Unreachable') {
                this.removeFromQueue(ext)
                  .then(() => {
                    this.addLog(
                      'INFO',
                      `Auto queue: ${ext} removed (PeerStatus=Unreachable)`,
                    );
                  })
                  .catch(() => {});
              }
            }, AsteriskService.PEER_DEBOUNCE_MS);

            this.peerDebounceTimers.set(ext, timer);
          }
          break;
        }
        case 'ContactStatus':
          // Only log Removed status (meaningful), skip Reachable/NonQualified noise
          if (fields['ContactStatus'] === 'Removed') {
            this.addLog(
              'EVENT',
              `ContactStatus: ${fields['URI']} = ${fields['ContactStatus']}`,
            );
          }
          break;
        case 'DeviceStateChange': {
          // Only log operator device state changes, skip Queue:* and trunk noise
          const device = fields['Device'] || '';
          if (device.startsWith('PJSIP/operator')) {
            this.addLog('EVENT', `DeviceState: ${device} = ${fields['State']}`);
          }
          break;
        }
        default:
          // Skip remaining noisy events silently
          break;
      }
    }
  }

  private disconnect() {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.stopKeepAlive();
    if (this.socket) {
      try {
        this.socket.write('Action: Logoff\r\n\r\n');
      } catch {
        /* ignore */
      }
      this.socket.removeAllListeners();
      this.socket.destroy();
      this.socket = null;
    }
    this.isConnected = false;
    this.addLog('INFO', 'AMI disconnected');
  }

  /**
   * Handle incoming call from SIP trunk вЂ” look up lead and notify all operators
   */
  private async handleIncomingCallEvent(callerNumber: string, channel: string) {
    try {
      this.addLog(
        'EVENT',
        `Incoming call from ${callerNumber} вЂ” looking up lead...`,
      );

      // Search lead by last 9 digits of phone
      const last9 = callerNumber.replace(/[^0-9]/g, '').slice(-9);
      let leadData: {
        leadId?: string;
        leadName?: string;
        leadFirstName?: string;
        leadLastName?: string;
        leadCountry?: string;
        leadJob?: string;
        leadAge?: number;
        leadStatus?: string;
        assignedOperatorId?: string;
      } = {};

      if (last9.length >= 9) {
        // Deterministic pick: most recently updated lead, ties broken by id.
        const leads = await this.leadRepo
          .createQueryBuilder('l')
          .leftJoinAndSelect('l.country', 'country')
          .leftJoinAndSelect('l.job', 'job')
          .where('right(l.phone, 9) = :phone', { phone: last9 })
          .orderBy('l.updatedAt', 'DESC')
          .addOrderBy('l.id', 'DESC')
          .take(2)
          .getMany();
        const lead = leads[0];
        if (leads.length > 1) {
          this.addLog(
            'EVENT',
            `Multiple leads share phone ${last9}; using most recent ${lead?.id}`,
          );
        }

        if (lead) {
          leadData = {
            leadId: lead.id,
            leadName: `${lead.firstName} ${lead.lastName}`.trim(),
            leadFirstName: lead.firstName || undefined,
            leadLastName: lead.lastName || undefined,
            leadCountry: lead.country?.name || lead.targetCountry || undefined,
            leadJob: lead.job?.title || lead.targetJob || undefined,
            leadAge: lead.age || undefined,
            leadStatus: lead.status || undefined,
            assignedOperatorId: lead.operatorId || undefined,
          };
          this.addLog(
            'EVENT',
            `Lead found: ${leadData.leadName} (${leadData.leadId})`,
          );
        } else {
          this.addLog('EVENT', `No lead found for ${callerNumber}`);
        }
      }

      // Notify all online operators via WebSocket
      this.notificationGateway.sendIncomingCall({
        channel,
        callerNumber,
        ...leadData,
      });

      // Create call record in DB for EVERY incoming call (answered or not)
      // Retry once on failure to handle transient DB issues
      const recordData = {
        leadId: leadData.leadId,
        leadName: leadData.leadName,
        leadPhone: callerNumber,
        type: CallType.INCOMING,
        asteriskChannel: channel,
      };
      let callRecord: any = null;
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          callRecord =
            await this.callRecordService.createCallRecord(recordData);
          break;
        } catch (recErr: any) {
          this.addLog(
            'ERROR',
            `Failed to create incoming call record (attempt ${attempt}/2): ${recErr.message}`,
          );
          if (attempt < 2)
            await new Promise((r) => setTimeout(r, 500)); // brief pause before retry
        }
      }
      if (callRecord) {
        // Track channel -> recordId for later updates (AgentConnect, Hangup)
        const baseChannel = channel.split(';')[0];
        this.incomingCallMap.set(baseChannel, {
          recordId: callRecord.id,
          callerNumber,
          startTime: Date.now(),
        });
        this.addLog(
          'EVENT',
          `Incoming call record created: ${callRecord.id} for ${callerNumber} (channel: ${baseChannel})`,
        );
      }
    } catch (err: any) {
      this.addLog('ERROR', `handleIncomingCallEvent error: ${err.message}`);
    }
  }

  /**
   * Handle DialBegin — assign operatorId to incoming call when routed to operator
   */
  private async handleDialBeginOperatorAssign(
    srcChannel: string,
    destChannel: string,
  ) {
    try {
      if (!destChannel || !srcChannel) return;
      // destChannel looks like PJSIP/operator2-00001ed1
      const match = destChannel.match(/PJSIP\/(operator\d+)-/);
      if (!match) return;
      const operatorExt = match[1];

      // Find the tracked incoming call by source channel
      const baseChannel = srcChannel.split(';')[0];
      const tracked = this.incomingCallMap.get(baseChannel);
      if (!tracked) return;

      // Look up operator user by SIP extension
      const user = await this.findOnlineCrmOperatorByExt(operatorExt).catch(
        () => null,
      );
      if (!user?.id) return;

      // Update call record with operatorId (even before answer)
      await this.callRecordService.updateCallStatus(
        tracked.recordId,
        undefined, // don't change status yet
        { operatorId: user.id, operatorName: operatorExt },
      );
    } catch {
      /* non-critical */
    }
  }

  /**
   * Handle AgentConnect — an operator answered the incoming call
   */
  private async handleAgentConnectEvent(channel: string, memberName: string) {
    try {
      const baseChannel = channel.split(';')[0];
      const tracked = this.incomingCallMap.get(baseChannel);
      if (!tracked) return;

      const operatorExt = memberName.replace('PJSIP/', '');

      // Try to find the operator's user ID by their SIP extension
      let operatorId: string | undefined;
      try {
        const user = await this.findOnlineCrmOperatorByExt(operatorExt);
        if (user?.id) operatorId = user.id;
      } catch {
        /* non-critical */
      }

      await this.callRecordService.updateCallStatus(
        tracked.recordId,
        CallStatus.ANSWERED,
        {
          answeredAt: new Date(),
          operatorId,
          operatorName: operatorExt,
        },
      );

      this.addLog(
        'EVENT',
        `Incoming call ${tracked.recordId} answered by ${operatorExt}${operatorId ? ` (userId: ${operatorId})` : ''}`,
      );
    } catch (err: any) {
      this.addLog('ERROR', `handleAgentConnectEvent error: ${err.message}`);
    }
  }

  /**
   * Handle Hangup — update incoming call record with final status.
   * Duration is calculated from answeredAt (talk time only), not from startTime (which includes ringing).
   */
  private async handleHangupEvent(
    channel: string,
    cause: string,
    causeTxt: string,
  ) {
    try {
      const baseChannel = channel.split(';')[0];
      
      // BUG-01: Check both incoming and outgoing call maps
      const tracked = this.incomingCallMap.get(baseChannel);
      const outTracked = this.outgoingCallMap.get(baseChannel);
      
      // If neither map has this channel, nothing to do
      if (!tracked && !outTracked) return;

      const now = new Date();

      // Handle incoming call hangup
      if (tracked) {
        try {
          const record = await this.callRecordService.getCallById(tracked.recordId);
          if (!record) {
            this.incomingCallMap.delete(baseChannel);
            return;
          }

          // Resolve recording path from tracked VarSet RECORD_FILE
          let recordingPath: string | undefined;
          if (tracked.recordFile) {
            // RECORD_FILE contains path without extension; actual file is .wav
            const filename = tracked.recordFile.split('/').pop();
            recordingPath = filename ? `${filename}.wav` : undefined;
          }

          if (record.status === CallStatus.ANSWERED) {
            // Talk-time only: answeredAt → now. If answeredAt is missing on an
            // ANSWERED record (race), fall back to 0 rather than including ringing
            // time — matches outgoing hangup logic and keeps totals accurate.
            const duration = record.answeredAt
              ? Math.round(
                  (now.getTime() - new Date(record.answeredAt).getTime()) / 1000,
                )
              : 0;
            await this.callRecordService.updateCallStatus(
              tracked.recordId,
              CallStatus.ANSWERED,
              { duration, endedAt: now, recordingPath },
            );
            this.addLog(
              'EVENT',
              `Incoming call ${tracked.recordId} ended: cause=${cause} (${causeTxt}), talk-duration=${duration}s`,
            );
          } else {
            const status = cause === '17' ? CallStatus.BUSY : CallStatus.NO_ANSWER;
            await this.callRecordService.updateCallStatus(
              tracked.recordId,
              status,
              { duration: 0, endedAt: now, recordingPath },
            );
            // Auto-mark missed incoming calls as pending callback
            await this.callRecordService.markAsPendingCallback(tracked.recordId);
            this.addLog(
              'EVENT',
              `Incoming call ${tracked.recordId} ended: cause=${cause} (${causeTxt}), status=${status}`,
            );
          }

          this.incomingCallMap.delete(baseChannel);
        } catch (err: any) {
          this.addLog('ERROR', `handleHangupEvent (incoming) error: ${err.message}`);
        }
      }

      // Handle outgoing call hangup — update duration, endedAt, and recording path
      if (outTracked) {
        const now = new Date();
        // Resolve recording path
        let recordingPath: string | undefined;
        if (outTracked.recordFile) {
          const filename = outTracked.recordFile.split('/').pop();
          recordingPath = filename ? `${filename}.wav` : undefined;
        }

        // Calculate duration from answeredAt if available
        const outRecordId = outTracked.recordId;
        if (outRecordId) {
          const outRecord =
            await this.callRecordService.getCallById(outRecordId);
          if (outRecord && !outRecord.endedAt) {
            const duration = outRecord.answeredAt
              ? Math.round(
                  (now.getTime() -
                    new Date(outRecord.answeredAt).getTime()) /
                    1000,
                )
              : 0;
            const status =
              outRecord.status === CallStatus.ANSWERED
                ? CallStatus.ANSWERED
                : duration > 0
                  ? CallStatus.ANSWERED
                  : CallStatus.NO_ANSWER;
            await this.callRecordService.updateCallStatus(
              outRecordId,
              status,
              {
                duration,
                endedAt: now,
                recordingPath,
              },
            );
            this.addLog(
              'EVENT',
              `Outgoing call ${outRecordId} ended: duration=${duration}s${recordingPath ? `, recording=${recordingPath}` : ''}`,
            );
          } else if (recordingPath && outRecord) {
            // Record already ended (by frontend completeCall) — just link recording
            await this.callRecordService.updateCallStatus(
              outRecordId,
              undefined,
              { recordingPath },
            );
          }
        } else if (recordingPath) {
          // No recordId linked yet — try to find by operator extension
          const match = baseChannel.match(/PJSIP\/(operator\d+)-/);
          if (match) {
            const ext = match[1];
            const user = await this.findOnlineCrmOperatorByExt(ext).catch(
              () => null,
            );
            if (user?.id) {
              await this.callRecordService.updateLatestOutgoingRecording(
                user.id,
                recordingPath,
                new Date(outTracked.startTime - 5000),
              );
              this.addLog(
                'EVENT',
                `Outgoing call recording saved: ${recordingPath} for ${ext}`,
              );
            }
          }
        }
        this.outgoingCallMap.delete(baseChannel);
      }
    } catch {
      /* non-critical */
    }
  }

  /**
   * When an outgoing (AMI originate) call's remote party answers,
   * notify the operator's browser so it can switch from "ringing" to "active".
   */
  private async handleOutgoingAnswered(channel: string, destChannel: string) {
    try {
      // The operator channel is the one matching PJSIP/operatorN-*
      const opMatch =
        channel.match(/PJSIP\/(operator\d+)-/) ||
        destChannel.match(/PJSIP\/(operator\d+)-/);
      if (!opMatch) return;
      const ext = opMatch[1];
      const user = await this.findOnlineCrmOperatorByExt(ext).catch(() => null);
      if (!user?.id) return;
      this.notificationGateway.sendCallStateChanged(user.id, {
        callId: 'outgoing',
        status: 'answered',
      });
      this.addLog('EVENT', `Outgoing call answered — notified ${ext}`);
    } catch {
      /* non-critical */
    }
  }

  private startKeepAlive() {
    this.stopKeepAlive();
    this.keepAliveTimer = setInterval(() => {
      if (this.socket && this.isConnected) {
        // BUG-02: Send Ping through command queue for proper ActionID handling
        this.sendCommand('Action: Ping', 5000).catch(() => {
          this.addLog('WARN', 'Keep-alive ping failed');
          this.isConnected = false;
          this.stopKeepAlive();
          this.scheduleReconnect();
        });
      }
    }, 30000);
  }

  private stopKeepAlive() {
    if (this.keepAliveTimer) {
      clearInterval(this.keepAliveTimer);
      this.keepAliveTimer = null;
    }
  }

  private scheduleReconnect() {
    if (this.reconnectTimer) return;
    this.addLog('INFO', 'Scheduling AMI reconnect in 15s...');
    this.reconnectTimer = setTimeout(async () => {
      this.reconnectTimer = null;
      if (!this.isConnected) {
        this.addLog('INFO', 'Attempting AMI reconnect...');
        const ok = await this.connect();
        if (ok) {
          // Resync Asterisk queue with currently online operators
          this.resyncQueueAfterReconnect();
        }
      }
    }, 15000);
  }

  /**
   * Resync Asterisk queue — ONLY add operators who are:
   * 1. Logged into CRM (WebSocket connected)
   * 2. Have a SIP extension assigned
   * 3. SIP endpoint is reachable
   */
  private async resyncQueueAfterReconnect() {
    try {
      // First, clear ALL dynamic members from queue to start fresh
      // Dynamically discover all current queue members instead of hardcoding
      const endpoints: string[] = [];
      try {
        const queueResp = await this.sendCommand(
          'Action: Command\r\nCommand: queue show operators\r\n',
          5000,
        );
        // Parse "PJSIP/operatorN" from queue show output
        const memberMatches = queueResp.matchAll(/PJSIP\/(operator\d+)/g);
        for (const m of memberMatches) {
          if (!endpoints.includes(m[1])) endpoints.push(m[1]);
        }
      } catch {
        // Fallback: try operator1-10 range
        for (let i = 1; i <= 10; i++) endpoints.push(`operator${i}`);
      }
      if (endpoints.length === 0) {
        // Safety fallback
        for (let i = 1; i <= 10; i++) endpoints.push(`operator${i}`);
      }
      for (const ext of endpoints) {
        await this.removeFromQueue(ext).catch(() => {});
      }
      this.addLog(
        'INFO',
        `Queue resync: cleared ${endpoints.length} dynamic members`,
      );

      // Only add operators that are online in CRM
      const onlineOps = this.notificationGateway.getOnlineOperators();
      let addedCount = 0;

      for (const op of onlineOps) {
        const user = (await this.leadRepo.manager
          .getRepository('User')
          .findOne({ where: { id: op.userId } })) as any;
        if (user?.sipExtension) {
          const ext = /^\d+$/.test(user.sipExtension)
            ? `operator${user.sipExtension}`
            : user.sipExtension;
          // Check if SIP endpoint is actually reachable
          try {
            assertAmiIdentifier('endpoint', ext, /^[A-Za-z0-9_-]{1,32}$/);
            const deviceStateResp = await this.sendCommand(
              `Action: Command\r\nCommand: pjsip show endpoint ${ext}\r\n`,
              3000,
            );
            const isAvailable =
              deviceStateResp.includes('Not in use') ||
              deviceStateResp.includes('Ringing') ||
              deviceStateResp.includes('In use');
            if (isAvailable) {
              const memberName =
                user.fullName || `${user.firstName} ${user.lastName}`;
              await this.addToQueue(ext, memberName).catch(() => {});
              addedCount++;
              this.addLog(
                'INFO',
                `Queue resync: added ${ext} (${memberName}) — CRM online + SIP available`,
              );
            } else {
              this.addLog(
                'DEBUG',
                `Queue resync skip: ${ext} — CRM online but SIP not available`,
              );
            }
          } catch {
            this.addLog(
              'DEBUG',
              `Queue resync skip: ${ext} — SIP check failed`,
            );
          }
        }
      }

      this.addLog(
        'INFO',
        `Queue resync complete: ${addedCount} operators added (${onlineOps.length} online in CRM)`,
      );
    } catch (err: any) {
      this.addLog('ERROR', `Queue resync failed: ${err.message}`);
    }
  }

  async forceReconnect(): Promise<boolean> {
    this.addLog('INFO', 'Force reconnect requested');
    this.disconnect();
    return this.connect();
  }

  private actionIdCounter = 0;

  private sendCommand(command: string, waitMs = 3000): Promise<string> {
    assertAmiCommandShape(command);
    return new Promise((resolve, reject) => {
      if (!this.socket || !this.isConnected) {
        reject(new Error('AMI not connected'));
        return;
      }
      // Add ActionID for response correlation (BUG-02)
      const actionId = `cmd-${++this.actionIdCounter}-${Date.now()}`;
      const cmdWithActionId = command + `ActionID: ${actionId}\r\n\r\n`;
      // Queue the command to prevent concurrent data handler conflicts
      this.commandQueue.push({ command: cmdWithActionId, waitMs, resolve, reject });
      this.processNextCommand();
    });
  }

  private processNextCommand() {
    if (this.isProcessingCommand || this.commandQueue.length === 0) return;
    this.isProcessingCommand = true;

    const { command, waitMs, resolve, reject } = this.commandQueue.shift()!;

    if (!this.socket || !this.isConnected) {
      this.isProcessingCommand = false;
      reject(new Error('AMI not connected'));
      this.processNextCommand();
      return;
    }

    let buf = '';
    let resolved = false;
    const done = () => {
      if (resolved) return;
      resolved = true;
      this.socket?.removeListener('data', handler);
      if (timer) clearTimeout(timer);
      this.isProcessingCommand = false;
      
      // Check for error response
      if (buf.includes('Response: Error')) {
        reject(new Error(`AMI Error: ${buf}`));
      } else {
        resolve(buf);
      }
      // Process next queued command
      this.processNextCommand();
    };
    const handler = (data: Buffer) => {
      const chunk = data.toString();
      buf += chunk;
      // NOTE: Do NOT call parseAmiEvents here - the main socket 'data' handler
      // already calls it for ALL incoming data. Calling it here would cause
      // double-parsing of events (BUG-02).
      if (buf.includes('Response:') && buf.includes('\r\n\r\n')) {
        setTimeout(done, 100);
      }
    };
    this.socket.on('data', handler);
    const cleanCmd = command.replace(/[\r\n]+$/, '') + '\r\n\r\n';
    this.socket.write(cleanCmd);
    const timer = setTimeout(() => {
      reject(new Error('AMI command timeout'));
      done();
    }, waitMs);
  }

  private async runCliCommand(cmd: string): Promise<string> {
    assertAmiText('CLI command', cmd);
    const response = await this.sendCommand(
      `Action: Command\r\nCommand: ${cmd}`,
      3000,
    );
    return response;
  }

  async getConnectionStatus(): Promise<{
    enabled: boolean;
    connected: boolean;
    host: string;
    port: number;
    sipPort: number;
  }> {
    return {
      enabled: this.enabled,
      connected: this.isConnected,
      host: this.host,
      port: this.port,
      sipPort: this.sipPort,
    };
  }

  /** operatorN -> SIP password, for every SIP_OPERATOR{N}_PASS that is set. */
  private getOperatorPasswords(): Record<string, string> {
    const passwords: Record<string, string> = {};
    for (let i = 1; i <= MAX_OPERATOR_EXTENSIONS; i++) {
      const pass = this.configService.get(`SIP_OPERATOR${i}_PASS`, '');
      if (pass) passwords[`operator${i}`] = pass;
    }
    return passwords;
  }

  /** Extensions that have a password configured, in numeric order. */
  getConfiguredExtensions(): string[] {
    return Object.keys(this.getOperatorPasswords());
  }

  /**
   * Resolve the exact Asterisk dial target for one browser tab.
   * Dialing "PJSIP/operatorN" picks a single (arbitrary) contact of the AOR,
   * which may be another tab/device or a dead WebSocket. Dialing
   * "PJSIP/operatorN/<contact-uri>" reaches the tab that pressed "Call".
   */
  async resolveContactChannel(
    endpoint: string,
    contactToken: string,
  ): Promise<string | null> {
    // A Command reply can be cut short on a busy AMI socket: retry once, then
    // throw so the caller falls back instead of reporting "not registered".
    for (let attempt = 0; attempt < 2; attempt++) {
      const output = await this.runCliCommand(`pjsip show aor ${endpoint}`);
      if (isCompleteAorOutput(output)) {
        const uri = findContactUri(output, contactToken);
        return uri ? `PJSIP/${endpoint}/${uri}` : null;
      }
    }
    throw new Error(`Incomplete "pjsip show aor ${endpoint}" reply`);
  }

  getWebRTCConfig(sipExtension: string): {
    wsUrl: string;
    wssUrl: string;
    extension: string;
    password: string;
    domain: string;
    turnServer: { urls: string; username: string; credential: string };
    stunServer: { urls: string };
  } {
    const passwords = this.getOperatorPasswords();

    const turnUsername = this.configService.get('TURN_USERNAME', '');
    const turnCredential = this.configService.get('TURN_CREDENTIAL', '');

    // No silent fallback to operator1: two users on one extension make
    // Asterisk deliver AMI callbacks to the wrong browser ("stuck connecting").
    const extension = sipExtension;
    if (!extension) {
      throw new Error(
        "Sizga SIP liniya biriktirilmagan va bo'sh liniya qolmagan. Administratorga murojaat qiling.",
      );
    }
    if (!passwords[extension] || passwords[extension] === '') {
      throw new Error(
        `SIP password not configured for extension: ${extension}. Set SIP_${extension.toUpperCase()}_PASS env variable.`,
      );
    }

    const wssUrl = this.configService.get('WSS_URL', '');
    const publicHost = this.configService.get('SIP_DOMAIN', '') || this.host;

    return {
      wsUrl: `ws://${this.host}:8088/ws`,
      wssUrl,
      extension,
      password: passwords[extension],
      domain: this.configService.get('SIP_DOMAIN', ''),
      turnServer: {
        urls: `turn:${publicHost}:3478`,
        username: turnUsername,
        credential: turnCredential,
      },
      stunServer: {
        urls: `stun:${publicHost}:3478`,
      },
    };
  }

  async checkWebRTCStatus(): Promise<{
    amiConnected: boolean;
    httpServer: string;
    httpRunning: boolean;
    transportWs: boolean;
    webrtcEndpoint: boolean;
    wsUrl: string;
    diagnosis: string;
  }> {
    if (!this.isConnected) {
      return {
        amiConnected: false,
        httpServer: 'Unknown',
        httpRunning: false,
        transportWs: false,
        webrtcEndpoint: false,
        wsUrl: `wss://${this.host}:8089/ws`,
        diagnosis:
          'AMI serverga ulanmagan РІР‚вЂќ backend Asteriskga ulana olmayapti',
      };
    }

    try {
      const httpStatus = await this.runCliCommand('http show status');
      const httpRunning =
        httpStatus.includes('8088') ||
        httpStatus.includes('8089') ||
        httpStatus.includes('Enabled and Bound');

      const transports = await this.runCliCommand('pjsip show transports');
      const hasWsTransport = transports.includes('transport-ws');

      const ep = await this.runCliCommand('pjsip show endpoint operator1');
      const hasWebRTC =
        ep.includes('webrtc') || ep.includes('dtls_auto_generate');

      let diagnosis = '';
      if (!httpRunning) {
        diagnosis =
          'Asterisk HTTP server ishlamayapti (port 8088). "СЂСџвЂќВ§ WebRTC sozlash" tugmasini bosing.';
      } else if (!hasWsTransport) {
        diagnosis =
          'WebSocket transport topilmadi. "СЂСџвЂќВ§ WebRTC sozlash" tugmasini bosing.';
      } else if (!hasWebRTC) {
        diagnosis =
          'Operator endpoint WebRTC sozlanmagan. "СЂСџвЂќВ§ WebRTC sozlash" tugmasini bosing.';
      } else {
        diagnosis = 'Hammasi tayyor РІР‚вЂќ WebRTC ishlashi kerak.';
      }

      return {
        amiConnected: true,
        httpServer: httpStatus.substring(0, 500),
        httpRunning,
        transportWs: hasWsTransport,
        webrtcEndpoint: hasWebRTC,
        wsUrl: `wss://${this.host}:8089/ws`,
        diagnosis,
      };
    } catch (err: any) {
      return {
        amiConnected: true,
        httpServer: `Error: ${err.message}`,
        httpRunning: false,
        transportWs: false,
        webrtcEndpoint: false,
        wsUrl: `wss://${this.host}:8089/ws`,
        diagnosis: `Tekshirish xatoligi: ${err.message}`,
      };
    }
  }

  /**
   * Get SIP trunk status for operator UI.
   * Returns structured data matching the SipStatus interface on frontend.
   */
  async getSipTrunkStatus(): Promise<{
    connected: boolean;
    registered: boolean;
    status: 'online' | 'offline' | 'error' | 'warning';
    endpoint: string;
    deviceState: string;
    registrationStatus: string;
    contact: string;
    channels: number;
    message: string;
  }> {
    if (!this.enabled) {
      return {
        connected: false,
        registered: false,
        status: 'offline',
        endpoint: 'disabled',
        deviceState: 'Disabled',
        registrationStatus: 'Disabled',
        contact: '',
        channels: 0,
        message: 'Asterisk disabled (ASTERISK_ENABLED=false)',
      };
    }
    const trunkName = this.discoveredTrunkName || 'uztelecom';

    if (!this.isConnected) {
      return {
        connected: false,
        registered: false,
        status: 'offline',
        endpoint: trunkName,
        deviceState: 'Unknown',
        registrationStatus: 'Unknown',
        contact: '',
        channels: 0,
        message: 'AMI serverga ulanmagan',
      };
    }

    try {
      // Get endpoint status
      const epResult = await this.executeAction('Command', {
        Command: `pjsip show endpoint ${trunkName}`,
      });
      const epRaw = epResult.data || '';

      // Get AOR contacts
      const aorResult = await this.executeAction('Command', {
        Command: `pjsip show aor ${trunkName}-aor`,
      });
      const aorRaw = aorResult.data || '';

      // Get active channels count
      const chResult = await this.executeAction('Command', {
        Command: 'core show channels count',
      });
      const chRaw = chResult.data || '';

      // Parse device state
      let deviceState = 'Unknown';
      const dsMatch =
        epRaw.match(/DeviceState\s*:\s*(\S+)/i) ||
        epRaw.match(/(Unavailable|Not in use|In use|Busy|Idle)/i);
      if (dsMatch) deviceState = dsMatch[1];

      // Parse contact / registration
      let contact = '';
      let registrationStatus = 'Unknown';
      const contactMatch =
        aorRaw.match(/Contact\s*:\s*(.+)/i) ||
        epRaw.match(/Contact\s*:\s*(.+)/i);
      if (contactMatch) {
        contact = contactMatch[1].trim();
      }

      // Check outbound registration status
      try {
        const regRaw = await this.runCliCommand('pjsip show registrations');
        if (regRaw.includes('Registered')) {
          registrationStatus = 'Registered';
        } else if (regRaw.includes('Rejected')) {
          registrationStatus = 'Rejected';
        } else if (regRaw.includes('Unregistered')) {
          registrationStatus = 'Unregistered';
        }
      } catch {
        registrationStatus = 'Unknown';
      }

      const sipTrunkHost = this.configService.get('SIP_TRUNK_HOST', '');
      const isAvail = !epRaw.toLowerCase().includes('unavailable');
      const hasContact =
        contact.length > 0 ||
        (sipTrunkHost.length > 0 && aorRaw.includes(sipTrunkHost));
      const isRegistered = registrationStatus === 'Registered';

      // Parse channels
      let channels = 0;
      const chMatch = chRaw.match(/(\d+)\s+active\s+channel/i);
      if (chMatch) channels = parseInt(chMatch[1], 10);

      // Determine overall status
      let status: 'online' | 'offline' | 'error' | 'warning' = 'offline';
      let message = '';

      if (isRegistered && (isAvail || hasContact)) {
        status = 'online';
        message = `Trunk ${trunkName} ishlayapti (Registered)`;
      } else if (isRegistered) {
        status = 'online';
        message = `Trunk ${trunkName} registered`;
      } else if (isAvail || hasContact) {
        status = 'warning';
        message = `Trunk ${trunkName} mavjud, lekin registratsiya o'tmagan`;
      } else {
        // Try qualify
        try {
          await this.executeAction('Command', {
            Command: `pjsip qualify ${trunkName}-aor`,
          });
        } catch {}
        status = 'warning';
        message = `Trunk ${trunkName} mavjud, lekin holati noaniq`;
      }

      return {
        connected: true,
        registered: status === 'online',
        status,
        endpoint: trunkName,
        deviceState,
        registrationStatus,
        contact: contact || (sipTrunkHost ? `sip:${sipTrunkHost}:5060` : ''),
        channels,
        message,
      };
    } catch (err: any) {
      this.addLog('ERROR', `getSipTrunkStatus error: ${err.message}`);
      return {
        connected: this.isConnected,
        registered: false,
        status: 'error',
        endpoint: trunkName,
        deviceState: 'Error',
        registrationStatus: 'Error',
        contact: '',
        channels: 0,
        message: `Xatolik: ${err.message}`,
      };
    }
  }

  async getEndpoints(): Promise<EndpointStatus[]> {
    try {
      const raw = await this.runCliCommand('pjsip show endpoints');
      const endpoints: EndpointStatus[] = [];
      const lines = raw.split('\n');

      for (const line of lines) {
        const match = line.match(
          /^\s*([\w-]+)\s+(Unavailable|Not in use|In use|Busy|Unknown)/i,
        );
        if (match) {
          endpoints.push({
            name: match[1].trim(),
            status: match[2].trim(),
          });
        }
      }
      this.addLog('INFO', `getEndpoints: found ${endpoints.length} endpoints`);
      return endpoints;
    } catch (err) {
      this.addLog('ERROR', `getEndpoints error: ${err}`);
      return [];
    }
  }

  async getEndpointDetail(name: string): Promise<Record<string, unknown>> {
    assertAmiIdentifier('endpoint name', name);
    try {
      const raw = await this.runCliCommand(`pjsip show endpoint ${name}`);
      return { name, raw, parsed: this.parseAmiOutput(raw) };
    } catch {
      return { name, raw: '', parsed: {} };
    }
  }

  async getAorStatus(name: string): Promise<Record<string, unknown>> {
    assertAmiIdentifier('AOR name', name);
    try {
      const raw = await this.runCliCommand(`pjsip show aor ${name}`);
      return { name, raw, parsed: this.parseAmiOutput(raw) };
    } catch {
      return { name, raw: '', parsed: {} };
    }
  }

  async getRegistrations(): Promise<Record<string, unknown>> {
    try {
      const raw = await this.runCliCommand('pjsip show registrations');
      return { raw, parsed: this.parseAmiOutput(raw) };
    } catch {
      return { raw: '', parsed: {} };
    }
  }

  async getTransports(): Promise<Record<string, unknown>> {
    try {
      const raw = await this.runCliCommand('pjsip show transports');
      return { raw, parsed: this.parseAmiOutput(raw) };
    } catch {
      return { raw: '', parsed: {} };
    }
  }

  async qualifyAor(name: string): Promise<string> {
    assertAmiIdentifier('AOR name', name);
    try {
      const raw = await this.runCliCommand(`pjsip qualify ${name}`);
      return raw;
    } catch {
      return 'Failed to qualify';
    }
  }

  async getSipDebugStatus(): Promise<Record<string, unknown>> {
    try {
      const raw = await this.runCliCommand('pjsip show settings');
      return { raw };
    } catch {
      return { raw: '' };
    }
  }

  async toggleSipLogger(enable: boolean): Promise<string> {
    const cmd = enable ? 'pjsip set logger on' : 'pjsip set logger off';
    try {
      return await this.runCliCommand(cmd);
    } catch {
      return 'Failed';
    }
  }

  /**
   * Auto-deploy WebRTC on first startup (runs ONCE per process):
   * 1. Check HTTP/WebSocket status
   * 2. Deploy configs using direct printf (no base64 for small files)
   * 3. Try module reload first, then full restart only if needed
   */
  private async autoDeployWebRTC() {
    this.webrtcDeployAttempted = true;
    try {
      this.addLog(
        'INFO',
        'СЂСџРЉС’ WebRTC auto-deploy: checking HTTP + WebSocket...',
      );

      const httpStatus = await this.runCliCommand('http show status');
      const httpRunning =
        httpStatus.includes('8088') ||
        httpStatus.includes('8089') ||
        httpStatus.includes('Enabled and Bound');

      const transports = await this.runCliCommand('pjsip show transports');
      const hasWsTransport = transports.includes('transport-ws');

      const ep = await this.runCliCommand('pjsip show endpoint operator1');
      const hasWebRTC =
        ep.includes('webrtc') || ep.includes('dtls_auto_generate');

      this.addLog(
        'INFO',
        `  Status: HTTP:8088=${httpRunning}, transport-ws=${hasWsTransport}, webrtc=${hasWebRTC}`,
      );

      // If everything is already working, verify auth exists too
      if (httpRunning && hasWsTransport && hasWebRTC) {
        const authCheck = await this.runCliCommand(
          'pjsip show auth operator1-auth',
        );
        const hasAuth =
          authCheck.includes('operator1') && authCheck.includes('userpass');
        if (hasAuth) {
          this.addLog(
            'INFO',
            '  РІСљвЂ¦ All WebRTC configs OK РІР‚вЂќ skipping deploy',
          );
          return;
        }
        this.addLog(
          'WARN',
          '  РІС™В РїС‘РЏ operator1-auth missing РІР‚вЂќ forcing pjsip.conf deploy',
        );
      }

      if (!httpRunning) {
        this.addLog('INFO', '  Deploying http.conf via printf...');
        await this.executeShellCommand(
          "printf '[general]\\nenabled=yes\\nbindaddr=0.0.0.0\\nbindport=8088\\n' > /etc/asterisk/http.conf",
        );
        await new Promise((r) => setTimeout(r, 500));
        await this.executeShellCommand(
          'chown asterisk:asterisk /etc/asterisk/http.conf',
        );
        await new Promise((r) => setTimeout(r, 300));
        this.addLog('INFO', '  РІСљвЂ¦ http.conf written via printf');
      }

      const modulesConf = [
        '[modules]',
        'autoload=yes',
        '',
        '; HTTP server for WebSocket',
        'preload = res_http.so',
        'preload = res_http_websocket.so',
        '',
        '; PJSIP and WebSocket transport',
        'preload = res_pjsip.so',
        'preload = res_pjsip_transport_udp.so',
        'preload = res_pjsip_transport_websocket.so',
        '',
        'load = res_http.so',
        'load = res_http_websocket.so',
        'load = res_pjsip_transport_websocket.so',
        '',
        '; CURL function for dialplan route-lookup',
        'load = func_curl.so',
        '',
        '; Queue for call distribution',
        'load = app_queue.so',
        '',
        'noload = chan_sip.so',
        'noload = res_hep_pjsip.so',
      ].join('\n');
      const modulesB64 = Buffer.from(modulesConf, 'utf8').toString('base64');
      this.addLog('INFO', '  Deploying modules.conf via single-pipe base64...');
      await this.executeShellCommand(
        `printf '%s' '${modulesB64}' | base64 -d > /etc/asterisk/modules.conf`,
      );
      await new Promise((r) => setTimeout(r, 500));
      await this.executeShellCommand(
        'chown asterisk:asterisk /etc/asterisk/modules.conf',
      );

      this.addLog(
        'INFO',
        '  Deploying pjsip.conf (with explicit DTLS cert)...',
      );
      // Ensure DTLS cert exists before deploying pjsip.conf
      await this.executeShellCommand('mkdir -p /etc/asterisk/keys');
      await this.executeShellCommand(
        'test -f /etc/asterisk/keys/asterisk.crt || openssl req -x509 -newkey rsa:2048 -keyout /etc/asterisk/keys/asterisk.key -out /etc/asterisk/keys/asterisk.crt -days 3650 -nodes -subj "/CN=Asterisk/O=GermLife" 2>/dev/null',
      );
      await this.executeShellCommand(
        'chown -R asterisk:asterisk /etc/asterisk/keys',
      );
      const pjsipConf = this.buildDefaultPjsipConf();
      await this.writeConfigFile('/etc/asterisk/pjsip.conf', pjsipConf);
      this.addLog('INFO', '  РІСљвЂ¦ pjsip.conf deployed with WebRTC support');

      const rtpConf = [
        '[general]',
        'rtpstart=10000',
        'rtpend=20000',
        'strictrtp=yes',
        'icesupport=yes',
        'stunaddr=stun.l.google.com:19302',
      ].join('\n');
      const rtpB64 = Buffer.from(rtpConf, 'utf8').toString('base64');
      await this.executeShellCommand(
        `printf '%s' '${rtpB64}' | base64 -d > /etc/asterisk/rtp.conf`,
      );
      await new Promise((r) => setTimeout(r, 300));
      await this.executeShellCommand(
        'chown asterisk:asterisk /etc/asterisk/rtp.conf',
      );
      this.addLog('INFO', '  rtp.conf deployed (icesupport)');

      // Step 4.6: Deploy queues.conf for call distribution
      const queuesConf = this.buildQueuesConf();
      const queuesB64 = Buffer.from(queuesConf, 'utf8').toString('base64');
      await this.executeShellCommand(
        `printf '%s' '${queuesB64}' | base64 -d > /etc/asterisk/queues.conf`,
      );
      await new Promise((r) => setTimeout(r, 300));
      await this.executeShellCommand(
        'chown asterisk:asterisk /etc/asterisk/queues.conf',
      );
      this.addLog('INFO', '  queues.conf deployed (ringinuse=no)');

      await this.executeShellCommand(
        'iptables -C INPUT -p tcp --dport 8088 -j ACCEPT 2>/dev/null || iptables -I INPUT -p tcp --dport 8088 -j ACCEPT',
      );

      this.addLog(
        'INFO',
        '  СЂСџвЂќвЂћ Trying module reload http (no restart)...',
      );
      await this.runCliCommand('module load res_http.so');
      await new Promise((r) => setTimeout(r, 500));
      await this.runCliCommand('module reload http');
      await new Promise((r) => setTimeout(r, 2000));

      // Verify HTTP after reload
      const httpAfterReload = await this.runCliCommand('http show status');
      const httpUpAfterReload =
        httpAfterReload.includes('8088') ||
        httpAfterReload.includes('Enabled and Bound');

      if (httpUpAfterReload) {
        this.addLog('INFO', '  РІСљвЂ¦ HTTP server started via module reload!');
        // Always reload pjsip since we always deploy pjsip.conf
        await this.runCliCommand('pjsip reload');
        await new Promise((r) => setTimeout(r, 1000));
        // Reload queue and dialplan
        await this.runCliCommand('module load app_queue.so');
        await this.runCliCommand('queue reload all');
        await this.runCliCommand('dialplan reload');
        await new Promise((r) => setTimeout(r, 500));
        // Verify operator1 loaded
        const verifyEp = await this.runCliCommand(
          'pjsip show endpoint operator1',
        );
        const epLoaded =
          verifyEp.includes('operator1') &&
          !verifyEp.includes('Unable to find');
        this.addLog('INFO', `  operator1 loaded after reload: ${epLoaded}`);
        this.addLog(
          'INFO',
          'СЂСџРЉС’ WebRTC auto-deploy complete (no restart needed)',
        );
        return;
      }

      this.addLog(
        'INFO',
        '  Module reload insufficient РІР‚вЂќ full Asterisk restart...',
      );
      const ok = await this.restartAsteriskAndReconnect();
      if (ok) {
        this.addLog(
          'INFO',
          'СЂСџРЉС’ WebRTC auto-deploy complete (after restart)',
        );
      } else {
        this.addLog(
          'WARN',
          '  РІС™В РїС‘РЏ Restart completed but HTTP may still be down',
        );
      }
    } catch (err: any) {
      this.addLog('WARN', `WebRTC auto-deploy error: ${err.message}`);
    }
  }

  /**
   * Restart Asterisk via systemctl and reconnect AMI.
   * Used by autoDeployWebRTC and deployDefaultConfig.
   */
  private async restartAsteriskAndReconnect(): Promise<boolean> {
    try {
      // IMPORTANT: Run restart in background with delay so the AMI command
      // completes before Asterisk kills itself. Without nohup/&, the restart
      // kills the AMI connection mid-command and never actually restarts.
      await this.executeShellCommand(
        'nohup sh -c "sleep 2 && systemctl restart asterisk" > /dev/null 2>&1 &',
      );

      // Immediately tear down old connection РІР‚вЂќ Asterisk will die in ~2s
      this.addLog('INFO', '  РІРЏС– Tearing down old AMI connection...');
      this.isConnected = false;
      this.stopKeepAlive();
      if (this.socket) {
        this.socket.removeAllListeners();
        this.socket.destroy();
        this.socket = null;
      }

      // Wait for Asterisk to fully restart (2s delay + ~8s startup)
      this.addLog('INFO', '  РІРЏС– Waiting 15s for Asterisk to restart...');
      await new Promise((r) => setTimeout(r, 15000));

      // Reconnect РІР‚вЂќ skip auto-deploy to avoid command interleaving
      this.addLog(
        'INFO',
        '  СЂСџвЂќвЂћ Reconnecting AMI (skip auto-deploy)...',
      );
      const ok = await this.connect(true);

      if (ok) {
        // Wait 2s for Asterisk to fully stabilize before checking
        await new Promise((r) => setTimeout(r, 2000));

        // Verify HTTP is now running
        const httpAfter = await this.runCliCommand('http show status');
        const httpOk =
          httpAfter.includes('8088') || httpAfter.includes('Enabled and Bound');

        const trAfter = await this.runCliCommand('pjsip show transports');
        const wsOk = trAfter.includes('transport-ws');

        this.addLog(
          'INFO',
          `  ${httpOk ? 'РІСљвЂ¦' : 'РІСњРЉ'} HTTP:8088=${httpOk} | ${wsOk ? 'РІСљвЂ¦' : 'РІСњРЉ'} transport-ws=${wsOk}`,
        );

        if (!httpOk) {
          // Try loading HTTP module manually after restart
          this.addLog('INFO', '  Trying module load/reload http...');
          await this.runCliCommand('module load res_http.so');
          await this.runCliCommand('module reload http');
          await new Promise((r) => setTimeout(r, 2000));
          const httpRetry = await this.runCliCommand('http show status');
          const httpRetryOk =
            httpRetry.includes('8088') ||
            httpRetry.includes('Enabled and Bound');
          this.addLog(
            'INFO',
            `  After module reload: HTTP:8088=${httpRetryOk}`,
          );
          return httpRetryOk && wsOk;
        }

        return httpOk && wsOk;
      } else {
        this.addLog('ERROR', '  РІСњРЉ AMI reconnect failed after restart');
        return false;
      }
    } catch (err: any) {
      this.addLog('ERROR', `  Restart error: ${err.message}`);
      return false;
    }
  }

  /**
   * Auto-discover trunk name when AMI connects.
   * Only deploys extensions.conf if the dialplan is missing or broken.
   * NEVER writes pjsip.conf here РІР‚вЂќ the server has a working PJSIP config.
   */
  private async autoDeployDialplan() {
    try {
      this.addLog(
        'INFO',
        'СЂСџвЂќВ§ Auto-deploy: discovering trunk and checking dialplan...',
      );

      // Step 1: Discover trunk endpoint name from live PJSIP data
      const endpointRaw = await this.runCliCommand('pjsip show endpoints');
      const endpointNames: string[] = [];
      for (const line of endpointRaw.split('\n')) {
        const m = line.match(/Endpoint:\s+([\w-]+)/);
        if (m) endpointNames.push(m[1].trim());
      }
      this.addLog('INFO', `  Live endpoints: [${endpointNames.join(', ')}]`);

      // Find the trunk endpoint (not operator*)
      const trunkCandidates = [
        'uztelecom',
        'uztelecom-trunk',
        'trunk',
        'provider',
      ];
      let trunkName = 'uztelecom'; // safe default matching server config
      for (const candidate of trunkCandidates) {
        if (endpointNames.includes(candidate)) {
          trunkName = candidate;
          break;
        }
      }
      this.discoveredTrunkName = trunkName;
      this.addLog('INFO', `  РІСљвЂ¦ Using trunk endpoint: ${trunkName}`);

      // Step 2: Check if dialplan is already correct РІР‚вЂќ don't overwrite blindly
      const dpCheck = await this.runCliCommand('dialplan show from-internal');
      const hasDialplanDial =
        dpCheck.includes('Dial(') && dpCheck.includes('from-internal');
      const hasTrunkRef =
        dpCheck.includes(trunkName) || dpCheck.includes('${TRUNK}');

      if (hasDialplanDial && hasTrunkRef) {
        this.addLog(
          'INFO',
          `  РІСљвЂ¦ Dialplan [from-internal] already exists and looks correct РІР‚вЂќ skipping deploy`,
        );
        this.addLog(
          'INFO',
          `  СЂСџвЂњвЂ№ Endpoints: [${endpointNames.join(', ')}]`,
        );
        return;
      }

      this.addLog(
        'WARN',
        '  РІС™В РїС‘РЏ Dialplan missing or incomplete РІР‚вЂќ deploying now...',
      );

      // Step 3: Deploy extensions.conf via shell (Originate+System with base64)
      const dialplan = this.buildDialplan(trunkName, 'operator1');
      await this.writeConfigFile('/etc/asterisk/extensions.conf', dialplan);
      this.addLog('INFO', '  extensions.conf written via shell');

      // Step 4: Reload dialplan only (NOT pjsip РІР‚вЂќ it's already loaded correctly)
      const r2 = await this.runCliCommand('dialplan reload');
      this.addLog(
        'INFO',
        `РІСљвЂ¦ Dialplan deployed & reloaded: ${r2.substring(0, 100)}`,
      );

      // Step 5: Quick verification
      await new Promise((resolve) => setTimeout(resolve, 1000));
      const dpVerify = await this.runCliCommand('dialplan show from-internal');
      const hasDial = dpVerify.includes('Dial(');
      this.addLog(
        'INFO',
        `  СЂСџвЂњвЂ№ Dialplan from-internal has Dial(): ${hasDial}`,
      );
      this.addLog(
        'INFO',
        `  СЂСџвЂњвЂ№ Endpoints: [${endpointNames.join(', ')}]`,
      );

      // Step 6: Deploy Music On Hold config for pleasant hold music
      await this.deployMusicOnHold();
    } catch (err: any) {
      this.addLog('WARN', 'Auto-deploy error: ' + err.message);
    }
  }

  /**
   * Deploy Music On Hold configuration.
   * Ensures musiconhold.conf exists with default class pointing to /var/lib/asterisk/moh/
   * and generates a pleasant hold music file if none exist.
   */
  private async deployMusicOnHold() {
    try {
      this.addLog('INFO', 'Deploying Music On Hold configuration...');

      // Check if MoH module is loaded
      const mohCheck = await this.runCliCommand(
        'module show like res_musiconhold',
      );
      if (!mohCheck.includes('res_musiconhold')) {
        this.addLog('WARN', 'res_musiconhold module not loaded, loading...');
        await this.runCliCommand('module load res_musiconhold.so');
      }

      // Deploy musiconhold.conf
      const mohConf = `[general]

[default]
mode=files
directory=/var/lib/asterisk/moh
sort=random

[hold]
mode=files
directory=/var/lib/asterisk/moh
sort=random
`;
      await this.writeConfigFile('/etc/asterisk/musiconhold.conf', mohConf);

      // Ensure MoH directory exists and has files
      await this.executeShellCommand('mkdir -p /var/lib/asterisk/moh');

      // Check if any audio files exist in MoH directory
      const mohFiles = await this.runCliCommand(
        '!ls /var/lib/asterisk/moh/ 2>/dev/null | head -5',
      );

      if (
        !mohFiles.includes('.wav') &&
        !mohFiles.includes('.gsm') &&
        !mohFiles.includes('.ulaw') &&
        !mohFiles.includes('.sln') &&
        !mohFiles.includes('.sln16')
      ) {
        this.addLog(
          'INFO',
          'No MoH files found, generating pleasant hold music...',
        );
        // Generate pleasant hold music using sox if available
        await this.executeShellCommand(
          'which sox >/dev/null 2>&1 && sox -n -r 16000 -c 1 /var/lib/asterisk/moh/hold-music.sln16 ' +
            'synth 60 sine 440:660 sine 523:784 sine 330:550 ' +
            'fade 0.5 60 2 gain -10 2>/dev/null || true',
        );

        // Copy default Asterisk MoH if available
        await this.executeShellCommand(
          'cp /usr/share/asterisk/moh/*.* /var/lib/asterisk/moh/ 2>/dev/null || ' +
            'cp /var/lib/asterisk/sounds/en/queue-thankyou.* /var/lib/asterisk/moh/ 2>/dev/null || true',
        );

        await this.executeShellCommand(
          'chown -R asterisk:asterisk /var/lib/asterisk/moh/',
        );
      }

      // Reload MoH module
      await this.runCliCommand('moh reload');
      this.addLog('INFO', 'Music On Hold configured and reloaded');
    } catch (err: any) {
      this.addLog('WARN', `MoH deploy error: ${err.message}`);
    }
  }

  async originateCall(
    from: string,
    to: string,
    trunkName?: string,
    leadId?: string,
    targetChannel?: string,
  ): Promise<AmiResponse> {
    assertAmiIdentifier('from', from, /^[A-Za-z0-9_-]{1,32}$/);
    assertAmiText('destination', to, 64);
    if (trunkName) assertAmiIdentifier('trunk', trunkName);
    if (leadId) {
      assertAmiIdentifier('leadId', leadId, /^[A-Za-z0-9_-]{1,64}$/);
    }
    if (targetChannel) {
      assertAmiIdentifier(
        'targetChannel',
        targetChannel,
        /^[A-Za-z0-9\/@_.:;=+\-\[\]]{1,512}$/,
      );
    }

    // Use discovered trunk name if not explicitly provided
    const effectiveTrunk = trunkName || this.discoveredTrunkName;
    if (effectiveTrunk) assertAmiIdentifier('trunk', effectiveTrunk);
    // Normalize number: strip +, spaces, dashes; ensure 998XXXXXXXXX format
    let cleanNumber = to.replace(/[^0-9]/g, '');

    // Fix double country-code: 998998XXXXXXXXX -> 998XXXXXXXXX
    if (cleanNumber.startsWith('998998') && cleanNumber.length >= 15) {
      cleanNumber = cleanNumber.substring(3);
    }

    // Normalize to 998XXXXXXXXX format for consistent dialing
    if (cleanNumber.startsWith('998') && cleanNumber.length === 12) {
      // Already in correct format: 998XXXXXXXXX
    } else if (cleanNumber.startsWith('8') && cleanNumber.length === 10) {
      // 8XXXXXXXXX -> 998XXXXXXXXX (old Uzbek trunk prefix)
      cleanNumber = '998' + cleanNumber.substring(1);
    } else if (cleanNumber.startsWith('0') && cleanNumber.length === 10) {
      // 0XXXXXXXXX -> 998XXXXXXXXX
      cleanNumber = '998' + cleanNumber.substring(1);
    } else if (cleanNumber.length === 9 && !cleanNumber.startsWith('0')) {
      // XXXXXXXXX -> 998XXXXXXXXX
      cleanNumber = '998' + cleanNumber;
    }
    // Otherwise pass as-is (the dialplan catch-all will handle it)

    const actionId = `orig-${Date.now()}`;
    const recordFile = `${new Date().toISOString().replace(/[:.]/g, '-')}-${from}-${cleanNumber}`;

    this.addLog(
      'ORIG',
      `РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’`,
    );
    this.addLog('ORIG', `СЂСџвЂњС› ORIGINATE START`);
    this.addLog('ORIG', `  From (operator endpoint): ${from}`);
    this.addLog(
      'ORIG',
      `  To (destination number):  ${cleanNumber} (raw input: ${to})`,
    );
    this.addLog('ORIG', `  Trunk: ${effectiveTrunk}`);
    this.addLog('ORIG', `  LeadID: ${leadId || 'N/A'}`);
    this.addLog('ORIG', `  ActionID: ${actionId}`);
    this.addLog(
      'ORIG',
      `РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’РІвЂўС’`,
    );

    if (!this.isConnected || !this.socket || this.socket.destroyed) {
      this.addLog(
        'ERROR',
        'РІСњРЉ ORIGINATE FAILED: AMI not connected or socket destroyed',
      );
      return { success: false, data: '', error: 'AMI not connected' };
    }

    try {
      // -- Cached pre-flight: only check endpoint on first call or cache expired --
      const cacheKey = from;
      const cached = this.preflightCache.get(cacheKey);
      const now = Date.now();
      if (targetChannel) {
        // Exact contact was resolved just now — that is a fresher check than the cache.
        this.addLog('ORIG', `[Pre-flight] Target contact: ${targetChannel}`);
      } else if (
        !cached ||
        now - cached.checkedAt > AsteriskService.PREFLIGHT_CACHE_TTL
      ) {
        this.addLog(
          'ORIG',
          '[Pre-flight] Checking endpoint (first call or cache expired)...',
        );
        const epCheck = await this.runCliCommand(`pjsip show endpoint ${from}`);

        if (epCheck.includes('Unavailable')) {
          this.preflightCache.set(cacheKey, { valid: false, checkedAt: now });
          this.addLog('ERROR', `Endpoint "${from}" is UNAVAILABLE`);
          return {
            success: false,
            data: epCheck,
            actionId,
            error: `Operator "${from}" telefoni ulanmagan (Unavailable).`,
          };
        }
        this.preflightCache.set(cacheKey, { valid: true, checkedAt: now });
        this.addLog('ORIG', `Endpoint "${from}" OK РІР‚вЂќ cached for 5 min`);
      } else if (!cached.valid) {
        return {
          success: false,
          data: '',
          actionId,
          error: `Operator "${from}" telefoni ulanmagan (cached).`,
        };
      } else {
        this.addLog(
          'ORIG',
          `[Pre-flight] Using cached endpoint check for ${from}`,
        );
      }
      this.addLog('ORIG', `[Originate] Sending AMI Originate command...`);

      const vars: string[] = [
        `TRUNK=${effectiveTrunk}`,
        `RECORD_FILE=${recordFile}`,
      ];
      if (leadId) vars.push(`LEAD_ID=${leadId}`);

      // Build clean AMI command РІР‚вЂќ each header on its own line, terminated by \r\n\r\n
      const amiLines = [
        'Action: Originate',
        `ActionID: ${actionId}`,
        `Channel: ${targetChannel || `PJSIP/${from}`}`,
        `Context: from-internal`,
        `Exten: ${cleanNumber}`,
        `Priority: 1`,
        `CallerID: "${from}" <${from}>`,
        // Matches the browser's 15s "connecting" timeout, so the customer is
        // never dialed after the operator's screen has already given up.
        `Timeout: 15000`,
        `Async: true`,
        `Variable: ${vars.join(',')}`,
      ];

      const amiCommand = amiLines.join('\r\n') + '\r\n\r\n';

      this.addLog('ORIG', `AMI Command headers:\n  ${amiLines.join('\n  ')}`);

      // Send through command queue to avoid race conditions with other AMI commands
      const amiCommandNoTerminator = amiLines.join('\r\n');
      const response = await this.sendCommand(amiCommandNoTerminator, 6000);

      const success = response.includes('Response: Success');
      const hasError = response.includes('Response: Error');

      this.addLog('ORIG', `[Result] Response received:`);
      this.addLog('ORIG', `  Contains "Response: Success": ${success}`);
      this.addLog('ORIG', `  Contains "Response: Error":   ${hasError}`);

      if (hasError) {
        const errorMatch = response.match(/Message:\s*(.+?)(?:\r|\n)/);
        const errorMsg = errorMatch ? errorMatch[1].trim() : 'Unknown error';
        this.addLog('ERROR', `РІСњРЉ ORIGINATE FAILED: ${errorMsg}`);
        this.addLog(
          'ERROR',
          `   Full response:\n${response.substring(0, 800)}`,
        );
        return { success: false, data: response, actionId, error: errorMsg };
      }

      if (success) {
        this.addLog('ORIG', `РІСљвЂ¦ ORIGINATE QUEUED SUCCESSFULLY`);
        this.addLog('ORIG', `   Expected flow:`);
        this.addLog(
          'ORIG',
          `   1) Asterisk creates channel PJSIP/${from} РІвЂ вЂ™ MicroSIP rings`,
        );
        this.addLog('ORIG', `   2) Operator answers on MicroSIP`);
        this.addLog(
          'ORIG',
          `   3) Asterisk runs dialplan [from-internal] exten ${cleanNumber}`,
        );
        this.addLog(
          'ORIG',
          `   4) Dialplan calls Dial(PJSIP/${cleanNumber}@${effectiveTrunk})`,
        );
        const sipTrunkHost = this.configService.get('SIP_TRUNK_HOST', '');
        this.addLog(
          'ORIG',
          `   5) SIP INVITE sent to ${sipTrunkHost || '<SIP_TRUNK_HOST>'}:5060`,
        );
        this.addLog('ORIG', `   6) Destination phone rings`);
        this.addLog(
          'ORIG',
          `   Watch for Newchannel / DialBegin / DialEnd / Hangup events below РІВ¬вЂЎРїС‘РЏ`,
        );
      }

      return { success, data: response, actionId };
    } catch (err: any) {
      this.addLog(
        'ERROR',
        `РІСњРЉ ORIGINATE EXCEPTION: ${err.message}`,
        err.stack,
      );
      return { success: false, data: '', error: err.message };
    }
  }

  async deployPjsipConfig(config: {
    trunk: TrunkConfig;
    extensions: ExtensionConfig[];
  }): Promise<AmiResponse> {
    try {
      const pjsipConf = this.buildPjsipConf(config.trunk, config.extensions);
      await this.writeConfigFile('/etc/asterisk/pjsip.conf', pjsipConf);
      const reloadResult = await this.runCliCommand('pjsip reload');
      this.addLog('INFO', 'PJSIP config deployed and reloaded');
      return {
        success: true,
        data: `Config deployed. Reload: ${reloadResult}`,
      };
    } catch (err: any) {
      this.addLog('ERROR', `deployPjsipConfig error: ${err.message}`);
      return { success: false, data: '', error: err.message };
    }
  }

  async deployExtensionsConfig(dialplan: string): Promise<AmiResponse> {
    try {
      await this.writeConfigFile('/etc/asterisk/extensions.conf', dialplan);
      const reloadResult = await this.runCliCommand('dialplan reload');
      this.addLog('INFO', 'Dialplan deployed and reloaded');
      return {
        success: true,
        data: `Dialplan deployed. Reload: ${reloadResult}`,
      };
    } catch (err: any) {
      this.addLog('ERROR', `deployExtensionsConfig error: ${err.message}`);
      return { success: false, data: '', error: err.message };
    }
  }

  /**
   * Pause/Unpause an operator in the queue (DND toggle).
   */
  async pauseOperator(
    operator: string,
    pause: boolean,
    reason?: string,
  ): Promise<AmiResponse> {
    assertAmiIdentifier('operator', operator, /^[A-Za-z0-9_-]{1,32}$/);
    if (reason) assertAmiText('reason', reason, 200);
    const pauseVal = pause ? 'true' : 'false';
    const params: Record<string, string> = {
      Interface: `PJSIP/${operator}`,
      Paused: pauseVal,
      Queue: 'operators',
    };
    if (reason) params.Reason = reason;

    const result = await this.executeAction('QueuePause', params);
    this.addLog(
      'INFO',
      `Operator ${operator} ${pause ? 'paused' : 'unpaused'}${reason ? ` (${reason})` : ''}`,
    );
    return result;
  }

  /**
   * Find operator by SIP extension (e.g. "operator1" → ext "1").
   * 1) First check online operators (fast path).
   * 2) If not found, search ALL users in DB by sipExtension (handles offline operators,
   *    physical phones, and browser tab closures).
   */
  private async findOnlineCrmOperatorByExt(ext: string): Promise<any | null> {
    const online = await this.findOnlineOperatorByExt(ext);
    if (online) return online;

    // Fallback: active users only, by sipExtension in DB
    // Handles: offline operators, physical SIP phones, disconnected browsers
    const sipNum = ext.replace(/^operator/, '');
    const userRepo = this.leadRepo.manager.getRepository('User');
    const byNum = (await userRepo.findOne({
      where: { sipExtension: sipNum, isActive: true } as any,
    })) as any;
    if (byNum) return byNum;

    const byFull = (await userRepo.findOne({
      where: { sipExtension: ext, isActive: true } as any,
    })) as any;
    if (byFull) return byFull;

    return null;
  }

  /**
   * The operator-role user who is online in the CRM on this extension, if any.
   * Queue membership must come only from here: the DB fallback above can return
   * a ROP/CEO/admin on a shared line, whose browser auto-rejects queue calls.
   */
  private async findOnlineOperatorByExt(ext: string): Promise<any | null> {
    // ext = "operator1" → sipExtension could be "1" or "operator1"
    const sipNum = ext.replace(/^operator/, '');
    const userRepo = this.leadRepo.manager.getRepository('User');

    // getOnlineOperators() returns only role=operator users.
    // BUG-15: batch-load all online operators in one query instead of N+1.
    const onlineOps = this.notificationGateway.getOnlineOperators();
    const onlineIds = onlineOps.map((op) => op.userId).filter(Boolean);
    if (onlineIds.length === 0) return null;

    const users = (await userRepo.find({
      where: { id: In(onlineIds) },
      select: ['id', 'sipExtension', 'isActive'],
    })) as any[];

    for (const user of users) {
      if (user?.sipExtension && user.isActive !== false) {
        const userExt = /^\d+$/.test(user.sipExtension)
          ? `operator${user.sipExtension}`
          : user.sipExtension;
        if (userExt === ext || user.sipExtension === sipNum) {
          return user;
        }
      }
    }
    return null;
  }

  /**
   * Operatorni dinamik ravishda operators queue ga qo'shish.
   * Operator WebSocket orqali ulanganida notification gateway chaqiradi.
   * @param memberName — operator ismi (queue da ko'rinadi)
   */
  async addToQueue(
    operator: string,
    memberName?: string,
  ): Promise<AmiResponse> {
    const iface = `PJSIP/${operator}`;
    const params: Record<string, string> = {
      Queue: 'operators',
      Interface: iface,
      Penalty: '1',
    };
    if (memberName) {
      params.MemberName = memberName;
    }
    const result = await this.executeAction('QueueAdd', params);
    this.addLog(
      'INFO',
      `Operator ${operator}${memberName ? ` (${memberName})` : ''} added to queue`,
    );
    return result;
  }

  /**
   * Operatorni operators queue dan olib tashlash.
   * Operator uzilganida notification gateway chaqiradi.
   */
  async removeFromQueue(operator: string): Promise<AmiResponse> {
    const iface = `PJSIP/${operator}`;
    const result = await this.executeAction('QueueRemove', {
      Queue: 'operators',
      Interface: iface,
    });
    this.addLog('INFO', `Operator ${operator} removed from queue`);
    return result;
  }

  /**
   * Write a config file to the Asterisk server via AMI Originate+System.
   * Uses single-command base64 pipe РІР‚вЂќ NO chunking, NO temp files.
   * Base64 chars (A-Za-z0-9+/=) are shell-safe inside single quotes.
   */
  private async writeConfigFile(
    filePath: string,
    content: string,
  ): Promise<void> {
    if (!this.socket || !this.isConnected) {
      throw new Error('AMI not connected');
    }

    const filename = filePath.split('/').pop() || filePath;

    // Path traversal protection
    if (filePath.includes('..') || !filePath.startsWith('/etc/asterisk')) {
      this.addLog('ERROR', `WriteConfig blocked: invalid path ${filePath}`);
      return;
    }

    this.addLog(
      'INFO',
      `WriteConfig: ${filename} РІР‚вЂќ ${content.length} bytes`,
    );

    const b64 = Buffer.from(content, 'utf8').toString('base64');
    this.addLog('DEBUG', `  Base64 length: ${b64.length} chars`);

    // Single command РІР‚вЂќ no chunking, no temp files
    const ok = await this.executeShellCommand(
      `printf '%s' '${b64}' | base64 -d > ${filePath}`,
    );
    if (!ok) {
      this.addLog('WARN', `  writeConfigFile may have failed for ${filename}`);
    }
    await new Promise((r) => setTimeout(r, 500));

    // Set ownership
    await this.executeShellCommand(`chown asterisk:asterisk ${filePath}`);

    this.addLog('INFO', `  РІСљвЂ¦ ${filename} written (single-pipe base64)`);
  }

  /**
   * Execute a shell command on the Asterisk server via AMI Originate+System.
   * Uses sendCommand queue to prevent concurrent data handler conflicts.
   */
  private async executeShellCommand(cmd: string): Promise<boolean> {
    assertAmiText('shell command', cmd, 60000);
    if (!this.socket || !this.isConnected) {
      return false;
    }

    try {
      const actionId = `sh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const amiCmd = [
        'Action: Originate',
        `ActionID: ${actionId}`,
        'Channel: Local/s@default',
        'Application: System',
        `Data: ${cmd}`,
        'Async: yes',
      ].join('\r\n');

      const response = await this.sendCommand(amiCmd, 5000);
      return response.includes('Success');
    } catch (err: any) {
      this.addLog(
        'WARN',
        `Shell command error: ${cmd.substring(0, 100)} - ${err.message}`,
      );
      return false;
    }
  }

  /**
   * Asterisk serveridagi qo'ng'iroq yozuv fayllarini (.wav) butunlay o'chiradi.
   * Mavjud AMI System() kanali orqali ishlaydi (recording papkasi asterisk
   * userga tegishli, shuning uchun bu eng ishonchli yo'l). Best-effort:
   * AMI ulanmagan bo'lsa jim qaytadi — DB tozalanishi baribir davom etadi.
   *
   * recordingPaths — call_records.recording_path qiymatlari (to'liq yo'l yoki
   * faqat fayl nomi bo'lishi mumkin).
   */
  async deleteRecordings(recordingPaths: string[]): Promise<number> {
    if (!recordingPaths || recordingPaths.length === 0) return 0;

    const recordDir = this.configService.get<string>(
      'ASTERISK_RECORDING_DIR',
      '/var/spool/asterisk/recording',
    );

    // Faqat fayl nomini ajratib, qat'iy tekshiruvdan o'tkazamiz (shell-injection himoyasi)
    const safeFiles = Array.from(
      new Set(
        recordingPaths
          .map((p) =>
            p ? p.split('/').pop()!.split('\\').pop()!.trim() : '',
          )
          .filter((f) => /^[\w.+-]+\.wav$/.test(f)),
      ),
    );
    if (safeFiles.length === 0) return 0;

    if (!this.socket || !this.isConnected) {
      this.addLog(
        'WARN',
        `AMI ulanmagan — ${safeFiles.length} ta yozuv fayli o'chirilmadi (keyinroq tozalash mumkin)`,
      );
      return 0;
    }

    // Buyruq uzunligi cheklovi uchun bo'laklarga bo'lib o'chiramiz
    const CHUNK = 20;
    let attempted = 0;
    for (let i = 0; i < safeFiles.length; i += CHUNK) {
      const args = safeFiles
        .slice(i, i + CHUNK)
        .map((f) => `${recordDir}/${f}`)
        .join(' ');
      const ok = await this.executeShellCommand(`rm -f ${args}`);
      if (ok) attempted += Math.min(CHUNK, safeFiles.length - i);
    }

    this.addLog(
      'INFO',
      `${attempted}/${safeFiles.length} ta qo'ng'iroq yozuvi ${recordDir} dan o'chirildi`,
    );
    return attempted;
  }

  async reloadPjsip(): Promise<string> {
    try {
      return await this.runCliCommand('pjsip reload');
    } catch {
      return 'Reload failed';
    }
  }

  async reloadDialplan(): Promise<string> {
    try {
      return await this.runCliCommand('dialplan reload');
    } catch {
      return 'Reload failed';
    }
  }

  async restartAsterisk(): Promise<string> {
    try {
      return await this.runCliCommand('core restart now');
    } catch {
      return 'Restart failed';
    }
  }

  async getCurrentPjsipConf(): Promise<string> {
    try {
      const raw = await this.sendCommand(
        `Action: Command\r\nCommand: !cat /etc/asterisk/pjsip.conf`,
        5000,
      );
      return this.extractCommandOutput(raw);
    } catch {
      return '';
    }
  }

  async getCurrentExtensionsConf(): Promise<string> {
    try {
      const raw = await this.sendCommand(
        `Action: Command\r\nCommand: !cat /etc/asterisk/extensions.conf`,
        5000,
      );
      return this.extractCommandOutput(raw);
    } catch {
      return '';
    }
  }

  async getActiveChannels(): Promise<Record<string, unknown>> {
    try {
      const raw = await this.runCliCommand('core show channels');
      return { raw, parsed: this.parseAmiOutput(raw) };
    } catch {
      return { raw: '', parsed: {} };
    }
  }

  private buildPjsipConf(
    trunk: TrunkConfig,
    extensions: ExtensionConfig[],
  ): string {
    const lines: string[] = [];

    // Transport
    lines.push('; ========== TRANSPORT ==========');
    lines.push('[transport-udp]');
    lines.push('type=transport');
    lines.push(`protocol=${trunk.transport.toLowerCase()}`);
    lines.push(`bind=${trunk.asteriskIp}:${trunk.asteriskPort}`);
    lines.push('');

    // Trunk endpoint (IP auth РІР‚вЂќ no auth section)
    lines.push('; ========== SIP TRUNK (IP auth) ==========');
    lines.push(`[${trunk.trunkName}]`);
    lines.push('type=endpoint');
    lines.push(`context=${trunk.contextInbound}`);
    lines.push('disallow=all');
    lines.push(`allow=${trunk.codecs.join(',')}`);
    lines.push('direct_media=no');
    lines.push('rtp_symmetric=yes');
    lines.push('force_rport=yes');
    lines.push('rewrite_contact=yes');
    lines.push(`aors=${trunk.trunkName}-aor`);
    lines.push("; auth yo'q РІР‚вЂќ IP orqali autentifikatsiya");
    lines.push('');

    // Trunk AOR
    lines.push(`[${trunk.trunkName}-aor]`);
    lines.push('type=aor');
    lines.push(`contact=sip:${trunk.providerIp}:${trunk.providerPort}`);
    lines.push('qualify_frequency=30');
    lines.push('');

    // Trunk identify
    lines.push(`[${trunk.trunkName}-identify]`);
    lines.push('type=identify');
    lines.push(`endpoint=${trunk.trunkName}`);
    lines.push(`match=${trunk.providerIp}`);
    lines.push('; Provider IP orqali trafikni taniymiz');
    lines.push('');

    // Extensions
    for (const ext of extensions) {
      lines.push(`; ========== ${ext.name.toUpperCase()} ==========`);
      lines.push(`[${ext.name}]`);
      lines.push('type=endpoint');
      lines.push('context=from-internal');
      lines.push('disallow=all');
      lines.push(`allow=${ext.codecs.join(',')}`);
      lines.push(`auth=${ext.name}-auth`);
      lines.push(`aors=${ext.name}`);
      lines.push('direct_media=no');
      lines.push('rtp_symmetric=yes');
      lines.push('force_rport=yes');
      lines.push('rewrite_contact=yes');
      lines.push(`callerid="${ext.callerid}" <${ext.name}>`);
      lines.push('');

      // Extension auth
      lines.push(`[${ext.name}-auth]`);
      lines.push('type=auth');
      lines.push('auth_type=userpass');
      lines.push(`username=${ext.username}`);
      lines.push(`password=${ext.password}`);
      lines.push('');

      // Extension AOR (name must match endpoint name for REGISTER To-user matching)
      lines.push(`[${ext.name}]`);
      lines.push('type=aor');
      lines.push(`max_contacts=${ext.maxContacts}`);
      // Over the limit, drop dead/oldest contacts instead of rejecting the new tab
      lines.push('remove_existing=yes');
      lines.push('remove_unavailable=yes');
      lines.push('qualify_frequency=30');
      lines.push('');
    }

    return lines.join('\n');
  }

  /* -- Build queues.conf -- */

  buildQueuesConf(): string {
    const lines: string[] = [
      '[general]',
      'persistentmembers=no',
      'autofill=yes',
      'shared_lastcall=yes',
      'monitor-type=MixMonitor',
      '',
      '[operators]',
      'musicclass=default',
      // rrmemory = Round Robin Memory — qo'ng'iroqlar teng taqsimlanadi, har doim birinchi operatorga tushmasdan navbatma-navbat
      'strategy=rrmemory',
      // Ring for 25 seconds before trying next operator
      'timeout=25',
      'retry=1',
      'wrapuptime=5',
      // NO — band operator jiringlamaydi, keyingi bo'sh operatorga o'tadi
      'ringinuse=no',
      'announce-frequency=0',
      // monitor-format removed — explicit MixMonitor() in dialplan handles recording
      // strict — agar hech kim queue da bo'lmasa, qo'ng'iroq queue ga kirmaydi
      'joinempty=strict',
      // Keep waiting callers when members flap (browser reconnects); the
      // dialplan plays "all offline" only on JOINEMPTY or after 3 tries
      'leavewhenempty=no',
      // Max 10 calls in queue
      'maxlen=10',
      '',
      // No static members — operators are added/removed dynamically
      // via QueueAdd/QueueRemove when they connect/disconnect WebSocket
    ];
    return lines.join('\n');
  }

  buildDialplan(trunkName: string, defaultExtension: string): string {
    const trunkNumber = (
      this.configService.get<string>('SIP_TRUNK_USERNAME', '') || ''
    ).trim();
    if (!trunkNumber || trunkNumber === 'CHANGE_ME') {
      throw new Error(
        'Cannot build dialplan: SIP_TRUNK_USERNAME env variable is not configured',
      );
    }
    return `[general]
static=yes
writeprotect=no
clearglobalvars=yes

[globals]
TRUNK=${trunkName}
TRUNK_NUM=${trunkNumber}
RECORD_DIR=/var/spool/asterisk/recording

; ============================================================
; CRM-OUTBOUND РІР‚вЂќ used by AMI Originate from CRM
; Handles all Uzbekistan number formats:
;   998XXXXXXXXX (12 digits, full international)
;   0XXXXXXXXX   (10 digits, national with leading 0)
;   +998XXXXXXXXX (with plus prefix РІР‚вЂќ stripped by AMI)
;   XXXXXXXXX    (9 digits, local)
; ============================================================
[from-internal]

; 1. Full international: 998XXXXXXXXX (12 digits)
exten => _998XXXXXXXXX,1,NoOp(Outbound 998: \${EXTEN} from \${CALLERID(num)})
 same => n,Set(CALLERID(num)=\${TRUNK_NUM})
 same => n,Set(RECORD_FILE=\${RECORD_DIR}/\${STRFTIME(\${EPOCH},,%Y%m%d-%H%M%S)}-\${CALLERID(num)}-\${EXTEN})
 same => n,MixMonitor(\${RECORD_FILE}.wav,b)
 same => n,Dial(PJSIP/\${EXTEN}@\${TRUNK},60,tTkK)
 same => n,Set(DIALSTATUS_RESULT=\${DIALSTATUS})
 same => n,StopMixMonitor()
 same => n,GotoIf($["\${DIALSTATUS_RESULT}" = "BUSY"]?busy)
 same => n,GotoIf($["\${DIALSTATUS_RESULT}" = "NOANSWER"]?noanswer)
 same => n,GotoIf($["\${DIALSTATUS_RESULT}" = "CHANUNAVAIL"]?unavail)
 same => n,Hangup()
 same => n(busy),Hangup(17)
 same => n(noanswer),Hangup(19)
 same => n(unavail),Hangup(20)

; 2. National with 0 prefix: 0XXXXXXXXX (10 digits) -> strip 0, add 998
exten => _0XXXXXXXXX,1,NoOp(Outbound 0X: \${EXTEN} from \${CALLERID(num)})
 same => n,Set(FULL_NUM=998\${EXTEN:1})
 same => n,Set(CALLERID(num)=\${TRUNK_NUM})
 same => n,Set(RECORD_FILE=\${RECORD_DIR}/\${STRFTIME(\${EPOCH},,%Y%m%d-%H%M%S)}-\${CALLERID(num)}-\${FULL_NUM})
 same => n,MixMonitor(\${RECORD_FILE}.wav,b)
 same => n,Dial(PJSIP/\${FULL_NUM}@\${TRUNK},60,tTkK)
 same => n,Set(DIALSTATUS_RESULT=\${DIALSTATUS})
 same => n,StopMixMonitor()
 same => n,GotoIf($["\${DIALSTATUS_RESULT}" = "BUSY"]?busy)
 same => n,GotoIf($["\${DIALSTATUS_RESULT}" = "NOANSWER"]?noanswer)
 same => n,GotoIf($["\${DIALSTATUS_RESULT}" = "CHANUNAVAIL"]?unavail)
 same => n,Hangup()
 same => n(busy),Hangup(17)
 same => n(noanswer),Hangup(19)
 same => n(unavail),Hangup(20)

; 2b. National with 8 prefix: 8XXXXXXXXX (10 digits, old trunk prefix) -> strip 8, add 998
exten => _8XXXXXXXXX,1,NoOp(Outbound 8X: \${EXTEN} from \${CALLERID(num)})
 same => n,Set(FULL_NUM=998\${EXTEN:1})
 same => n,Set(CALLERID(num)=\${TRUNK_NUM})
 same => n,Set(RECORD_FILE=\${RECORD_DIR}/\${STRFTIME(\${EPOCH},,%Y%m%d-%H%M%S)}-\${CALLERID(num)}-\${FULL_NUM})
 same => n,MixMonitor(\${RECORD_FILE}.wav,b)
 same => n,Dial(PJSIP/\${FULL_NUM}@\${TRUNK},60,tTkK)
 same => n,Set(DIALSTATUS_RESULT=\${DIALSTATUS})
 same => n,StopMixMonitor()
 same => n,GotoIf($["\${DIALSTATUS_RESULT}" = "BUSY"]?busy)
 same => n,GotoIf($["\${DIALSTATUS_RESULT}" = "NOANSWER"]?noanswer)
 same => n,GotoIf($["\${DIALSTATUS_RESULT}" = "CHANUNAVAIL"]?unavail)
 same => n,Hangup()
 same => n(busy),Hangup(17)
 same => n(noanswer),Hangup(19)
 same => n(unavail),Hangup(20)

; 3. Local 9 digits: XXXXXXXXX -> add 998
exten => _XXXXXXXXX,1,NoOp(Outbound 9digit: \${EXTEN} from \${CALLERID(num)})
 same => n,Set(FULL_NUM=998\${EXTEN})
 same => n,Set(CALLERID(num)=\${TRUNK_NUM})
 same => n,Set(RECORD_FILE=\${RECORD_DIR}/\${STRFTIME(\${EPOCH},,%Y%m%d-%H%M%S)}-\${CALLERID(num)}-\${FULL_NUM})
 same => n,MixMonitor(\${RECORD_FILE}.wav,b)
 same => n,Dial(PJSIP/\${FULL_NUM}@\${TRUNK},60,tTkK)
 same => n,Set(DIALSTATUS_RESULT=\${DIALSTATUS})
 same => n,StopMixMonitor()
 same => n,GotoIf($["\${DIALSTATUS_RESULT}" = "BUSY"]?busy)
 same => n,GotoIf($["\${DIALSTATUS_RESULT}" = "NOANSWER"]?noanswer)
 same => n,GotoIf($["\${DIALSTATUS_RESULT}" = "CHANUNAVAIL"]?unavail)
 same => n,Hangup()
 same => n(busy),Hangup(17)
 same => n(noanswer),Hangup(19)
 same => n(unavail),Hangup(20)

; 4. Internal extension calls (operator-to-operator, 3-digit or operatorN)
exten => _XXX,1,NoOp(Internal: \${EXTEN} from \${CALLERID(num)})
 same => n,Set(RECORD_FILE=\${RECORD_DIR}/\${STRFTIME(\${EPOCH},,%Y%m%d-%H%M%S)}-internal-\${CALLERID(num)}-\${EXTEN})
 same => n,MixMonitor(\${RECORD_FILE}.wav,b)
 same => n,Dial(PJSIP/\${EXTEN},30)
 same => n,StopMixMonitor()
 same => n,Hangup()

; 5. Catch-all fallback for any other format
exten => _X.,1,NoOp(Direct dial fallback: \${EXTEN} from \${CALLERID(num)} via trunk \${TRUNK})
 same => n,Set(CALLERID(num)=\${TRUNK_NUM})
 same => n,Set(RECORD_FILE=\${RECORD_DIR}/\${STRFTIME(\${EPOCH},,%Y%m%d-%H%M%S)}-\${CALLERID(num)}-\${EXTEN})
 same => n,MixMonitor(\${RECORD_FILE}.wav,b)
 same => n,Dial(PJSIP/\${EXTEN}@\${IF(\${EXISTS(\${TRUNK})}?\${TRUNK}:${trunkName})},60,tTkK)
 same => n,Set(DIALSTATUS_RESULT=\${DIALSTATUS})
 same => n,StopMixMonitor()
 same => n,GotoIf($["\${DIALSTATUS_RESULT}" = "BUSY"]?busy)
 same => n,GotoIf($["\${DIALSTATUS_RESULT}" = "NOANSWER"]?noanswer)
 same => n,GotoIf($["\${DIALSTATUS_RESULT}" = "CHANUNAVAIL"]?unavail)
 same => n,Hangup()
 same => n(busy),Hangup(17)
 same => n(noanswer),Hangup(19)
 same => n(unavail),Hangup(20)

; ============================================================
; FROM-TRUNK — incoming calls from Uztelecom
; Smart routing:
;   1. IVR salomlashish (Playback)
;   2. CURL route-lookup: lead ning avvalgi operatorini topish
;   3. Agar topilsa — shu operatorga 20s Dial (ring timeout)
;   4. Agar band/javob bermasa — Queue(operators) ga tushadi
;   5. Agar hech kim javob bermasa — "band" xabari + kutish + qayta urinish
; ============================================================
[from-trunk]
exten => _X.,1,NoOp(Inbound: \${CALLERID(num)})
 same => n,Answer()
 same => n,Set(RETRY_COUNT=0)
 same => n,Playback(custom/imkon-greeting)
 same => n,Set(MONITOR_FILENAME=\${RECORD_DIR}/\${STRFTIME(\${EPOCH},,%Y%m%d-%H%M%S)}-incoming-\${CALLERID(num)})
 same => n,Set(ASSIGNED_OP=\${CURL(http://127.0.0.1:3000/api/v1/asterisk/route-lookup?phone=\${CALLERID(num)})})
 same => n,GotoIf($["\${ASSIGNED_OP}" = ""]?queue)
 same => n,NoOp(Sticky routing: trying \${ASSIGNED_OP} first)
 same => n,Set(OP_STATE=\${DEVICE_STATE(PJSIP/\${ASSIGNED_OP})})
 same => n,NoOp(Assigned operator \${ASSIGNED_OP} state: \${OP_STATE})
 same => n,GotoIf($["\${OP_STATE}" != "NOT_INUSE"]?queue)
 same => n,NoOp(Operator \${ASSIGNED_OP} bosh — togri ulanish)
 same => n,Set(OP_DIAL=\${PJSIP_DIAL_CONTACTS(\${ASSIGNED_OP})})
 same => n,GotoIf($["\${OP_DIAL}" = ""]?queue)
 same => n,Set(RECORD_FILE=\${RECORD_DIR}/\${STRFTIME(\${EPOCH},,%Y%m%d-%H%M%S)}-\${CALLERID(num)}-\${ASSIGNED_OP})
 same => n,MixMonitor(\${RECORD_FILE}.wav,b)
 same => n,Dial(\${OP_DIAL},20,tTkK)
 same => n,StopMixMonitor()
 same => n,NoOp(Assigned operator result: \${DIALSTATUS})
 same => n,GotoIf($["\${DIALSTATUS}" = "ANSWER"]?done)
 same => n(queue),NoOp(Falling through to operators queue)
 same => n(queue_retry),Set(RECORD_FILE=\${RECORD_DIR}/\${STRFTIME(\${EPOCH},,%Y%m%d-%H%M%S)}-incoming-\${CALLERID(num)}-queue)
 same => n,MixMonitor(\${RECORD_FILE}.wav,b)
 same => n,Queue(operators,tTkKr,,,120)
 same => n,StopMixMonitor()
 same => n,NoOp(Queue exited: \${QUEUESTATUS})
 same => n,GotoIf($["\${QUEUESTATUS}" = "JOINEMPTY"]?no_operators)
 same => n,GotoIf($["\${QUEUESTATUS}" = "LEAVEEMPTY"]?no_operators)
 same => n,Set(RETRY_COUNT=$[\${RETRY_COUNT} + 1])
 same => n,GotoIf($[\${RETRY_COUNT} > 2]?no_operators)
 same => n,Playback(custom/operator-busy)
 same => n,Wait(3)
 same => n,Goto(queue_retry)
 same => n(no_operators),Playback(custom/all-offline)
 same => n,Hangup()
 same => n(done),StopMixMonitor()
 same => n,Hangup()

exten => s,1,NoOp(Inbound s: \${CALLERID(num)})
 same => n,Answer()
 same => n,Set(RETRY_COUNT=0)
 same => n,Playback(custom/imkon-greeting)
 same => n,Set(MONITOR_FILENAME=\${RECORD_DIR}/\${STRFTIME(\${EPOCH},,%Y%m%d-%H%M%S)}-incoming-\${CALLERID(num)})
 same => n,Set(ASSIGNED_OP=\${CURL(http://127.0.0.1:3000/api/v1/asterisk/route-lookup?phone=\${CALLERID(num)})})
 same => n,GotoIf($["\${ASSIGNED_OP}" = ""]?queue)
 same => n,NoOp(Sticky routing: trying \${ASSIGNED_OP} first)
 same => n,Set(OP_STATE=\${DEVICE_STATE(PJSIP/\${ASSIGNED_OP})})
 same => n,NoOp(Assigned operator \${ASSIGNED_OP} state: \${OP_STATE})
 same => n,GotoIf($["\${OP_STATE}" != "NOT_INUSE"]?queue)
 same => n,NoOp(Operator \${ASSIGNED_OP} bosh — togri ulanish)
 same => n,Set(OP_DIAL=\${PJSIP_DIAL_CONTACTS(\${ASSIGNED_OP})})
 same => n,GotoIf($["\${OP_DIAL}" = ""]?queue)
 same => n,Set(RECORD_FILE=\${RECORD_DIR}/\${STRFTIME(\${EPOCH},,%Y%m%d-%H%M%S)}-\${CALLERID(num)}-\${ASSIGNED_OP})
 same => n,MixMonitor(\${RECORD_FILE}.wav,b)
 same => n,Dial(\${OP_DIAL},20,tTkK)
 same => n,StopMixMonitor()
 same => n,NoOp(Assigned operator result: \${DIALSTATUS})
 same => n,GotoIf($["\${DIALSTATUS}" = "ANSWER"]?done)
 same => n(queue),NoOp(Falling through to operators queue)
 same => n(queue_retry),Set(RECORD_FILE=\${RECORD_DIR}/\${STRFTIME(\${EPOCH},,%Y%m%d-%H%M%S)}-incoming-\${CALLERID(num)}-queue)
 same => n,MixMonitor(\${RECORD_FILE}.wav,b)
 same => n,Queue(operators,tTkKr,,,120)
 same => n,StopMixMonitor()
 same => n,NoOp(Queue exited: \${QUEUESTATUS})
 same => n,GotoIf($["\${QUEUESTATUS}" = "JOINEMPTY"]?no_operators)
 same => n,GotoIf($["\${QUEUESTATUS}" = "LEAVEEMPTY"]?no_operators)
 same => n,Set(RETRY_COUNT=$[\${RETRY_COUNT} + 1])
 same => n,GotoIf($[\${RETRY_COUNT} > 2]?no_operators)
 same => n,Playback(custom/operator-busy)
 same => n,Wait(3)
 same => n,Goto(queue_retry)
 same => n(no_operators),Playback(custom/all-offline)
 same => n,Hangup()
 same => n(done),StopMixMonitor()
 same => n,Hangup()

; ============================================================
; REC-START РІР‚" recording subroutine (called via U() on callee answer)
; ============================================================
[rec-start]
exten => s,1,MixMonitor(\${RECORD_FILE}.wav,b)
 same => n,Return()

; ============================================================
; DEFAULT РІР‚вЂќ required for AMI System() commands (executeShellCommand)
; ============================================================
[default]
exten => s,1,Answer()
 same => n,Wait(1)
 same => n,Hangup()

exten => _X.,1,NoOp(Default context: \${EXTEN})
 same => n,Hangup()
`;
  }

  /**
   * Execute arbitrary AMI Action and return response.
   * Uses sendCommand queue to prevent concurrent data handler conflicts.
   */
  async executeAction(
    action: string,
    params: Record<string, string> = {},
  ): Promise<AmiResponse> {
    assertAmiIdentifier('action', action, /^[A-Za-z][A-Za-z0-9]{1,64}$/);
    for (const [key, value] of Object.entries(params)) {
      assertAmiIdentifier('parameter name', key, /^[A-Za-z][A-Za-z0-9_-]{0,63}$/);
      assertAmiText(`parameter ${key}`, value);
    }

    if (!this.socket || this.socket.destroyed || !this.isConnected) {
      return { success: false, data: '', error: 'AMI not connected' };
    }

    try {
      const actionId = `exec-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      let cmd = `Action: ${action}\r\nActionID: ${actionId}`;
      for (const [key, value] of Object.entries(params)) {
        cmd += `\r\n${key}: ${value}`;
      }

      const response = await this.sendCommand(cmd, 5000);
      if (/Response:\s*Error/i.test(response)) {
        const message = response.match(/Message:\s*([^\r\n]+)/i)?.[1];
        return {
          success: false,
          data: response,
          error: message || 'AMI action failed',
        };
      }
      return { success: true, data: response };
    } catch (err: any) {
      return { success: false, data: '', error: err.message };
    }
  }

  /**
   * Get full diagnostic info about PJSIP trunk status
   */
  async getTrunkDiagnostics(): Promise<{
    pjsipEndpoints: string;
    pjsipTrunk: string;
    dialplan: string;
    channels: string;
    pjsipConf: string;
    extensionsConf: string;
  }> {
    this.addLog('INFO', 'СЂСџвЂќРЊ Running trunk diagnostics...');
    const [endpoints, trunk, dialplan, channels, pjsipConf, extensionsConf] =
      await Promise.all([
        this.executeAction('Command', { Command: 'pjsip show endpoints' }),
        this.executeAction('Command', {
          Command: `pjsip show endpoint ${this.discoveredTrunkName}`,
        }),
        this.executeAction('Command', {
          Command: 'dialplan show from-internal',
        }),
        this.executeAction('Command', { Command: 'core show channels' }),
        this.executeAction('Command', {
          Command:
            '!cat /etc/asterisk/pjsip.conf 2>/dev/null || echo "FILE NOT FOUND"',
        }),
        this.executeAction('Command', {
          Command:
            '!cat /etc/asterisk/extensions.conf 2>/dev/null || echo "FILE NOT FOUND"',
        }),
      ]);

    return {
      pjsipEndpoints: maskAsteriskSecrets(endpoints.data || 'N/A'),
      pjsipTrunk: maskAsteriskSecrets(trunk.data || 'N/A'),
      dialplan: maskAsteriskSecrets(dialplan.data || 'N/A'),
      channels: maskAsteriskSecrets(channels.data || 'N/A'),
      pjsipConf: maskAsteriskSecrets(pjsipConf.data || 'N/A'),
      extensionsConf: maskAsteriskSecrets(extensionsConf.data || 'N/A'),
    };
  }

  /**
   * Deploy the default PJSIP config and dialplan in one step.
   * This deploys the standard uztelecom trunk + operator1 setup.
   * WARNING: This writes pjsip.conf РІР‚вЂќ only call explicitly from admin UI, never on startup.
   */
  async deployDefaultConfig(): Promise<{
    pjsip: AmiResponse;
    dialplan: AmiResponse;
    reload: string;
  }> {
    this.addLog(
      'INFO',
      'СЂСџвЂќВ§ Deploying default PJSIP + Dialplan config...',
    );

    try {
      // Validate required env variables before writing any Asterisk/system configs
      const requiredVars = [
        'SIP_TRUNK_HOST',
        'SIP_TRUNK_USERNAME',
        'SIP_TRUNK_PASSWORD',
        'SIP_LOCAL_IP',
        'SIP_LOCAL_NET',
        'SIP_VLAN_GATEWAY',
        'SIP_EXTERNAL_IP',
        'TURN_USERNAME',
        'TURN_CREDENTIAL',
        'TURN_REALM',
      ];
      const missingVars = requiredVars.filter((key) => {
        const val = (this.configService.get<string>(key, '') || '').trim();
        return !val || val === 'CHANGE_ME';
      });
      if (missingVars.length > 0) {
        throw new Error(
          `Cannot deploy Asterisk config: missing or unconfigured env variables: ${missingVars.join(', ')}`,
        );
      }

      const sipLocalIp = this.configService.get<string>('SIP_LOCAL_IP', '').trim();
      const sipVlanGateway = this.configService.get<string>('SIP_VLAN_GATEWAY', '').trim();
      const sipVlanRoute = this.configService.get<string>('SIP_VLAN_ROUTE', '').trim();
      const turnRealm = this.configService.get<string>('TURN_REALM', '').trim();
      const turnUsername = this.configService.get<string>('TURN_USERNAME', '').trim();
      const turnCredential = this.configService.get<string>('TURN_CREDENTIAL', '').trim();

      // 1. Deploy pjsip.conf
      const pjsipConf = this.buildDefaultPjsipConf();
      await this.writeConfigFile('/etc/asterisk/pjsip.conf', pjsipConf);
      this.addLog('INFO', 'pjsip.conf written via shell');

      // 2. Deploy extensions.conf
      const dialplanConf = this.buildDialplan('uztelecom', 'operator1');
      await this.writeConfigFile('/etc/asterisk/extensions.conf', dialplanConf);
      this.addLog('INFO', 'extensions.conf written via shell');

      // 2.5 Deploy queues.conf
      const queuesConf = this.buildQueuesConf();
      await this.writeConfigFile('/etc/asterisk/queues.conf', queuesConf);
      this.addLog('INFO', 'queues.conf written via shell');

      // 3. Create recording directory
      await this.executeShellCommand('mkdir -p /var/spool/asterisk/recording');
      await this.executeShellCommand(
        'chown asterisk:asterisk /var/spool/asterisk/recording',
      );

      // 3.1 Generate DTLS certificate for WebRTC (if not exists)
      await this.executeShellCommand('mkdir -p /etc/asterisk/keys');
      await this.executeShellCommand(
        'test -f /etc/asterisk/keys/asterisk.crt || openssl req -x509 -newkey rsa:2048 -keyout /etc/asterisk/keys/asterisk.key -out /etc/asterisk/keys/asterisk.crt -days 3650 -nodes -subj "/CN=Asterisk/O=GermLife" 2>/dev/null',
      );
      await this.executeShellCommand(
        'chown -R asterisk:asterisk /etc/asterisk/keys',
      );
      this.addLog(
        'INFO',
        'СЂСџвЂќС’ DTLS certificate ensured at /etc/asterisk/keys/',
      );

      // 3.5 Setup VLAN 200 interface on eth1 for SIP trunk
      await this.executeShellCommand(
        'ip link add link eth1 name eth1.200 type vlan id 200 2>/dev/null || true',
      );
      await this.executeShellCommand(
        `ip addr add ${sipLocalIp}/24 dev eth1.200 2>/dev/null || true`,
      );
      await this.executeShellCommand('ip link set eth1.200 up');
      if (sipVlanRoute) {
        await this.executeShellCommand(
          `ip route add ${sipVlanRoute} via ${sipVlanGateway} dev eth1.200 2>/dev/null || true`,
        );
      }
      this.addLog(
        'INFO',
        `VLAN 200 (eth1.200) configured: ${sipLocalIp}/24, gw ${sipVlanGateway}${sipVlanRoute ? `, route ${sipVlanRoute}` : ''}`,
      );

      // 4. Ensure modules.conf loads all PJSIP + HTTP + WebSocket + CURL modules
      const modulesConf = [
        '[modules]',
        'autoload=yes',
        '',
        '; HTTP server for WebSocket (MUST preload res_http.so first)',
        'preload = res_http.so',
        'preload = res_http_websocket.so',
        '',
        '; PJSIP and WebSocket transport',
        'preload = res_pjsip.so',
        'preload = res_pjsip_transport_udp.so',
        'preload = res_pjsip_transport_websocket.so',
        '',
        'load = res_http.so',
        'load = res_http_websocket.so',
        'load = res_pjsip_transport_websocket.so',
        '',
        '; CURL function for dialplan route-lookup',
        'load = func_curl.so',
        '',
        '; Queue for call distribution',
        'load = app_queue.so',
        '',
        'noload = chan_sip.so',
        'noload = res_hep_pjsip.so',
      ].join('\n');
      const deployModulesB64 = Buffer.from(modulesConf, 'utf8').toString(
        'base64',
      );
      await this.executeShellCommand(
        `printf '%s' '${deployModulesB64}' | base64 -d > /etc/asterisk/modules.conf`,
      );
      await new Promise((r) => setTimeout(r, 500));
      await this.executeShellCommand(
        'chown asterisk:asterisk /etc/asterisk/modules.conf',
      );
      this.addLog(
        'INFO',
        'modules.conf written (with HTTP + WebSocket modules)',
      );

      // 4.5 Deploy http.conf via direct printf (most reliable for small files)
      this.addLog('INFO', 'Deploying http.conf via printf...');
      await this.executeShellCommand(
        "printf '[general]\\nenabled=yes\\nbindaddr=0.0.0.0\\nbindport=8088\\n' > /etc/asterisk/http.conf",
      );
      await new Promise((r) => setTimeout(r, 500));
      await this.executeShellCommand(
        'chown asterisk:asterisk /etc/asterisk/http.conf',
      );
      this.addLog(
        'INFO',
        'СЂСџРЉС’ http.conf deployed (WebSocket on port 8088)',
      );

      // 4.6 Deploy rtp.conf with stunaddr and proper port range
      this.addLog('INFO', 'Deploying rtp.conf...');
      const rtpConf = [
        '[general]',
        'rtpstart=10000',
        'rtpend=20000',
        'strictrtp=yes',
        'icesupport=yes',
      ].join('\n');
      const rtpB64 = Buffer.from(rtpConf, 'utf8').toString('base64');
      await this.executeShellCommand(
        `printf '%s' '${rtpB64}' | base64 -d > /etc/asterisk/rtp.conf`,
      );
      await new Promise((r) => setTimeout(r, 500));
      await this.executeShellCommand(
        'chown asterisk:asterisk /etc/asterisk/rtp.conf',
      );
      this.addLog('INFO', 'РІСљвЂ¦ rtp.conf deployed (stunaddr + icesupport)');

      // 4.7 Install and configure coturn TURN server for WebRTC NAT traversal
      this.addLog('INFO', 'Ensuring coturn TURN server...');
      await this.executeShellCommand(
        'which turnserver || apt-get install -y coturn 2>/dev/null',
      );
      const turnConf = [
        'listening-port=3478',
        'listening-ip=0.0.0.0',
        `relay-ip=${this.host}`,
        `external-ip=${this.host}`,
        'min-port=49152',
        'max-port=65535',
        'lt-cred-mech',
        `realm=${turnRealm}`,
        `user=${turnUsername}:${turnCredential}`,
        'fingerprint',
        'no-cli',
        'log-file=/var/log/turnserver/turnserver.log',
        'simple-log',
        'total-quota=100',
        'stale-nonce=600',
        'no-multicast-peers',
      ].join('\n');
      const turnB64 = Buffer.from(turnConf, 'utf8').toString('base64');
      await this.executeShellCommand(
        `printf '%s' '${turnB64}' | base64 -d > /etc/turnserver.conf`,
      );
      await this.executeShellCommand(
        'mkdir -p /var/log/turnserver && chown turnserver:turnserver /var/log/turnserver 2>/dev/null || true',
      );
      await this.executeShellCommand(
        "sed -i 's/^#TURNSERVER_ENABLED=1/TURNSERVER_ENABLED=1/' /etc/default/coturn 2>/dev/null || true",
      );
      await this.executeShellCommand(
        'systemctl enable coturn && systemctl restart coturn',
      );
      this.addLog('INFO', 'РІСљвЂ¦ coturn TURN server configured and running');

      // 5. Open firewall for SIP port 5060 + RTP range + TURN
      await this.executeShellCommand(
        'iptables -I INPUT -p udp --dport 5060 -j ACCEPT',
      );
      await this.executeShellCommand(
        'iptables -I INPUT -p tcp --dport 5060 -j ACCEPT',
      );
      await this.executeShellCommand(
        'iptables -I INPUT -p tcp --dport 8088 -j ACCEPT',
      );
      await this.executeShellCommand(
        'iptables -I INPUT -p udp --dport 10000:20000 -j ACCEPT',
      );
      await this.executeShellCommand(
        'iptables -I INPUT -p udp --dport 3478 -j ACCEPT',
      );
      await this.executeShellCommand(
        'iptables -I INPUT -p tcp --dport 3478 -j ACCEPT',
      );
      await this.executeShellCommand(
        'iptables -I INPUT -p udp --dport 49152:65535 -j ACCEPT',
      );
      this.addLog(
        'INFO',
        'СЂСџвЂќвЂњ Firewall opened for SIP 5060 + WS 8088 + RTP 10000-20000 + TURN 3478 + relay 49152-65535',
      );

      // 6. Check active calls before restart — guard against dropping live calls
      try {
        const channels = await this.runCliCommand('core show channels concise');
        const activeChannels = channels
          .split('\n')
          .filter(
            (l: string) =>
              l.trim() &&
              !l.includes('Response:') &&
              !l.includes('Privilege:') &&
              !l.includes('--END'),
          ).length;
        if (activeChannels > 0) {
          this.addLog(
            'WARN',
            `${activeChannels} active channels detected — performing graceful reload instead of restart`,
          );
          await this.runCliCommand('pjsip reload');
          await this.runCliCommand('dialplan reload');
          await this.runCliCommand('module reload app_queue.so');
          await this.runCliCommand('module reload res_http.so');
        } else {
          await this.restartAsteriskAndReconnect();
        }
      } catch {
        // Fallback to restart if channel check fails
        await this.restartAsteriskAndReconnect();
      }

      this.addLog(
        'INFO',
        'РІСљвЂ¦ Default config deployed: pjsip.conf + extensions.conf + modules.conf + http.conf + rtp.conf + restart + reconnect',
      );

      return {
        pjsip: { success: true, data: 'pjsip.conf deployed' },
        dialplan: { success: true, data: 'extensions.conf deployed' },
        reload:
          'Asterisk restarted. AMI reconnected. WebRTC ready on port 8088.',
      };
    } catch (err: any) {
      this.addLog('ERROR', `deployDefaultConfig error: ${err.message}`);
      return {
        pjsip: { success: false, data: '', error: err.message },
        dialplan: { success: false, data: '', error: err.message },
        reload: 'Failed',
      };
    }
  }

  /**
   * Build default pjsip.conf — credential auth with outbound registration.
   * Requires SIP_TRUNK_HOST, SIP_TRUNK_USERNAME, SIP_TRUNK_PASSWORD,
   * SIP_LOCAL_IP, SIP_LOCAL_NET, and SIP_EXTERNAL_IP env variables.
   */
  private buildDefaultPjsipConf(): string {
    const sipTrunkHost = (
      this.configService.get<string>('SIP_TRUNK_HOST', '') || ''
    ).trim();
    const sipTrunkUsername = (
      this.configService.get<string>('SIP_TRUNK_USERNAME', '') || ''
    ).trim();
    const sipTrunkPassword = (
      this.configService.get<string>('SIP_TRUNK_PASSWORD', '') || ''
    ).trim();
    const sipLocalIp = (
      this.configService.get<string>('SIP_LOCAL_IP', '') || ''
    ).trim();
    const sipLocalNet = (
      this.configService.get<string>('SIP_LOCAL_NET', '') || ''
    ).trim();
    const sipExternalIp = (
      this.configService.get<string>('SIP_EXTERNAL_IP', '') || ''
    ).trim();

    const missing = [
      ['SIP_TRUNK_HOST', sipTrunkHost],
      ['SIP_TRUNK_USERNAME', sipTrunkUsername],
      ['SIP_TRUNK_PASSWORD', sipTrunkPassword],
      ['SIP_LOCAL_IP', sipLocalIp],
      ['SIP_LOCAL_NET', sipLocalNet],
      ['SIP_EXTERNAL_IP', sipExternalIp],
    ]
      .filter(([, val]) => !val || val === 'CHANGE_ME')
      .map(([key]) => key);

    if (missing.length > 0) {
      throw new Error(
        `Cannot build pjsip.conf: missing or unconfigured env variables: ${missing.join(', ')}`,
      );
    }

    // Every line with a SIP_OPERATOR{N}_PASS — a fixed operator1-5 list here
    // would wipe the other lines from pjsip.conf on an auto-deploy
    const operators = Object.entries(this.getOperatorPasswords()).map(
      ([name, password]) => ({ name, password }),
    );

    const lines: string[] = [
      '; ========================================',
      '; PJSIP Configuration — Auto-generated by CRM',
      `; Date: ${new Date().toISOString()}`,
      '; Credential auth with outbound registration to SIP trunk',
      '; ========================================',
      '',
      '[global]',
      'type=global',
      'user_agent=GermLife CRM PBX',
      '',
      '; ========== TRANSPORT: External (UDP SIP trunk) ==========',
      '[transport-external]',
      'type=transport',
      'protocol=udp',
      `bind=${sipLocalIp}:5060`,
      `local_net=${sipLocalNet}`,
      `external_media_address=${sipLocalIp}`,
      `external_signaling_address=${sipLocalIp}`,
      '',
      '; ========== TRANSPORT: WebSocket (Browser WebRTC) ==========',
      '[transport-ws]',
      'type=transport',
      'protocol=ws',
      'bind=0.0.0.0',
      `local_net=${sipLocalNet}`,
      `external_media_address=${sipExternalIp}`,
      `external_signaling_address=${sipExternalIp}`,
      '',
      '; ========== TRANSPORT: Secure WebSocket (WSS for HTTPS) ==========',
      '[transport-wss]',
      'type=transport',
      'protocol=wss',
      'bind=0.0.0.0',
      `local_net=${sipLocalNet}`,
      `external_media_address=${sipExternalIp}`,
      `external_signaling_address=${sipExternalIp}`,
      '',
      '; ========== SIP TRUNK AUTH (Uztelecom credentials) ==========',
      '[uztelecom-auth]',
      'type=auth',
      'auth_type=userpass',
      `username=${sipTrunkUsername}`,
      `password=${sipTrunkPassword}`,
      '',
      '; ========== SIP TRUNK REGISTRATION (Outbound to Uztelecom) ==========',
      '[uztelecom-registration]',
      'type=registration',
      'transport=transport-external',
      'outbound_auth=uztelecom-auth',
      `server_uri=sip:${sipTrunkHost}`,
      `client_uri=sip:${sipTrunkUsername}@${sipTrunkHost}`,
      'retry_interval=60',
      'max_retries=100',
      'expiration=3600',
      '',
      '; ========== SIP TRUNK ENDPOINT (Uztelecom) ==========',
      '[uztelecom-aor]',
      'type=aor',
      `contact=sip:${sipTrunkHost}:5060`,
      'qualify_frequency=30',
      '',
      '[uztelecom-identify]',
      'type=identify',
      'endpoint=uztelecom',
      `match=${sipTrunkHost}/32`,
      '',
      '[uztelecom]',
      'type=endpoint',
      'transport=transport-external',
      'context=from-trunk',
      'disallow=all',
      'allow=alaw,ulaw',
      'aors=uztelecom-aor',
      'outbound_auth=uztelecom-auth',
      'direct_media=no',
      'rtp_symmetric=yes',
      'force_rport=yes',
      'rewrite_contact=yes',
      'ice_support=no',
      'trust_id_inbound=yes',
      'send_rpid=yes',
      'send_pai=yes',
      `from_domain=${sipLocalIp}`,
      `from_user=${sipTrunkUsername}`,
      '',
    ];

    // Generate operator endpoints (WebRTC-enabled)
    for (const op of operators) {
      lines.push(
        `; ========== ${op.name.toUpperCase()} (WebRTC) ==========`,
        `[${op.name}]`,
        'type=aor',
        // Up to 10 registrations (tabs/devices); over the limit drop dead/oldest
        // contacts instead of rejecting the new tab
        'max_contacts=10',
        'remove_existing=yes',
        'remove_unavailable=yes',
        'qualify_frequency=30',
        '',
        `[${op.name}-auth]`,
        'type=auth',
        'auth_type=userpass',
        `username=${op.name}`,
        `password=${op.password}`,
        '',
        `[${op.name}]`,
        'type=endpoint',
        'transport=transport-ws',
        'context=from-internal',
        'disallow=all',
        'allow=ulaw,alaw,opus',
        `auth=${op.name}-auth`,
        `aors=${op.name}`,
        'direct_media=no',
        'rtp_symmetric=yes',
        'force_rport=yes',
        'rewrite_contact=yes',
        // Operator is considered BUSY after 1 concurrent call
        'device_state_busy_at=1',
        // WebRTC=yes enables: use_avpf, dtls, ice, rtcp_mux, bundle (a=mid), media_use_received_transport
        'webrtc=yes',
        'dtls_cert_file=/etc/asterisk/keys/asterisk.crt',
        'dtls_private_key=/etc/asterisk/keys/asterisk.key',
        `callerid="${op.name}" <${op.name}>`,
        '',
      );
    }

    return lines.join('\n');
  }

  /* Greeting Audio Methods */

  async deployGreetingAudio(
    audioData: Buffer,
    fileName: string,
  ): Promise<{ success: boolean; message: string; path?: string; fileName?: string }> {
    try {
      const fs = require('fs');
      const path = require('path');
      const { execSync } = require('child_process');

      // Asterisk server dagi to'g'ri yo'l (/usr/share/asterisk = astdatadir)
      const remoteDir = '/usr/share/asterisk/sounds/custom';
      const remoteDirEn = '/usr/share/asterisk/sounds/en/custom';
      const localPath = path.join(process.cwd(), 'uploads', 'greetings');

      // BUG-11: Ensure .wav extension for Asterisk audio files
      const wavFileName = fileName.endsWith('.wav') ? fileName : `${fileName}.wav`;

      // Lokal papkani yaratish (backup)
      if (!fs.existsSync(localPath)) {
        fs.mkdirSync(localPath, { recursive: true });
      }
      const localFile = path.join(localPath, wavFileName);
      fs.writeFileSync(localFile, audioData);

      // Asterisk server ga ham saqlash (backend va Asterisk bir server da)
      for (const dir of [remoteDir, remoteDirEn]) {
        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        const remoteFile = path.join(dir, wavFileName);
        fs.writeFileSync(remoteFile, audioData);
        try {
          execSync(`chown asterisk:asterisk ${remoteFile}`);
        } catch {
          /* ignore if not root */
        }
      }

      const remoteFile = path.join(remoteDir, wavFileName);
      this.logger.log(`Greeting audio deployed: ${remoteFile} (+ en/custom)`);

      return {
        success: true,
        message: 'Greeting audio deployed to Asterisk sounds directory',
        path: remoteFile,
        fileName: wavFileName,
      };
    } catch (error) {
      this.logger.error(`Failed to deploy greeting audio: ${error.message}`);
      return {
        success: false,
        message: `Failed to deploy: ${error.message}`,
      };
    }
  }

  async listGreetingAudios(): Promise<{
    success: boolean;
    files: string[];
    message?: string;
  }> {
    try {
      const fs = require('fs');
      const path = require('path');

      const localPath = path.join(process.cwd(), 'uploads', 'greetings');

      if (!fs.existsSync(localPath)) {
        return {
          success: true,
          files: [],
          message: 'No greeting audios found',
        };
      }

      const files = fs.readdirSync(localPath);

      return {
        success: true,
        files: files.filter(
          (f: string) =>
            f.endsWith('.wav') || f.endsWith('.mp3') || f.endsWith('.gsm'),
        ),
      };
    } catch (error) {
      this.logger.error(`Failed to list greeting audios: ${error.message}`);
      return {
        success: false,
        files: [],
        message: `Failed to list: ${error.message}`,
      };
    }
  }

  private parseAmiOutput(raw: string): Record<string, string> {
    const result: Record<string, string> = {};
    const lines = raw.split('\n');
    for (const line of lines) {
      const idx = line.indexOf(':');
      if (idx > 0) {
        const key = line.substring(0, idx).trim();
        const val = line.substring(idx + 1).trim();
        if (key && val && !key.startsWith('--')) {
          result[key] = val;
        }
      }
    }
    return result;
  }

  private extractCommandOutput(raw: string): string {
    const lines = raw.split('\n');
    const output: string[] = [];
    let capturing = false;

    for (const line of lines) {
      if (line.includes('--END COMMAND--')) break;
      if (capturing) output.push(line);
      if (line.includes('Output:') || line.includes('Privilege: Command')) {
        capturing = true;
      }
    }
    return output.join('\n').trim();
  }
}
