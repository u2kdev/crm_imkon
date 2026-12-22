import { BadRequestException } from '@nestjs/common';
import { AsteriskService } from './asterisk.service';

function serviceWithAmiResponse(response: string) {
  const service = Object.create(AsteriskService.prototype) as AsteriskService;
  const sendCommand = jest.fn().mockResolvedValue(response);
  Object.assign(service, {
    socket: { destroyed: false },
    isConnected: true,
    sendCommand,
    discoveredTrunkName: 'trunk',
  });
  return { service, sendCommand };
}

describe('AsteriskService AMI action security', () => {
  it('rejects CRLF in an action parameter before sending', async () => {
    const { service, sendCommand } = serviceWithAmiResponse('Response: Success');
    await expect(
      service.executeAction('QueuePause', {
        Reason: 'test\r\nAction: System',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(sendCommand).not.toHaveBeenCalled();
  });

  it('returns a real failure for Response: Error', async () => {
    const { service } = serviceWithAmiResponse(
      'Response: Error\r\nMessage: Permission denied\r\n\r\n',
    );
    await expect(service.executeAction('Ping')).resolves.toMatchObject({
      success: false,
      error: 'Permission denied',
    });
  });

  it('rejects an injected leadId before call setup', async () => {
    const { service, sendCommand } = serviceWithAmiResponse('Response: Success');
    await expect(
      service.originateCall(
        'operator1',
        '123456789',
        undefined,
        'lead\r\nAction: System',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(sendCommand).not.toHaveBeenCalled();
  });

  it('rejects an injected queue pause reason', async () => {
    const { service, sendCommand } = serviceWithAmiResponse('Response: Success');
    await expect(
      service.pauseOperator('operator1', true, 'reason\nAction: System'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(sendCommand).not.toHaveBeenCalled();
  });
});
