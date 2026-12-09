import { BadGatewayException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TaskAssistantService } from './task-assistant.service';

function mockResponse(plan: unknown) {
  return {
    ok: true,
    json: async () => ({ status: 'completed', output: [
      { type: 'message', content: [{ type: 'output_text', text: JSON.stringify(plan) }] },
    ] }),
  } as Response;
}

describe('TaskAssistantService', () => {
  afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });

  it('turns the estimate into a local calendar date and deduplicates checklist suggestions', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-31T19:00:00Z'));
    const provider = jest.spyOn(globalThis, 'fetch').mockResolvedValue(mockResponse({
      subtasks: [' Review scope ', 'review scope', 'Write draft'], daysFromToday: 2, deadlineReason: 'Allow one review day.',
    }));
    const assistant = new TaskAssistantService(new ConfigService({ OPENAI_API_KEY: 'test-only' }));

    const plan = await assistant.suggest('user-123', 'Publish update', 'Internal outline', 'Asia/Ho_Chi_Minh');

    expect(plan).toEqual({ subtasks: ['Review scope', 'Write draft'], dueDate: '2027-01-03', deadlineReason: 'Allow one review day.' });
    const request = provider.mock.calls[0][1];
    const body = JSON.parse(String(request?.body));
    expect(body.store).toBe(false);
    expect(JSON.parse(body.input)).toEqual({
      title: 'Publish update', description: 'Internal outline', today: '2027-01-01', timeZone: 'Asia/Ho_Chi_Minh',
    });
  });

  it('rejects a deadline in the past even if returned by the provider', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(mockResponse({
      subtasks: ['Make a draft'], daysFromToday: -1, deadlineReason: 'Invalid estimate',
    }));
    const assistant = new TaskAssistantService(new ConfigService({ OPENAI_API_KEY: 'test-only' }));
    await expect(assistant.suggest('user-123', 'Publish update')).rejects.toBeInstanceOf(BadGatewayException);
  });

  it('returns a configuration error before contacting the provider when no API key is present', async () => {
    const provider = jest.spyOn(globalThis, 'fetch');
    const assistant = new TaskAssistantService(new ConfigService({ OPENAI_API_KEY: '' }));
    await expect(assistant.suggest('user-123', 'Publish update')).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(provider).not.toHaveBeenCalled();
  });
});
