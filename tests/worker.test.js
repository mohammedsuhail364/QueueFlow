jest.mock('../src/queue/redisClient.js', () => ({
  client: {
    set:   jest.fn().mockResolvedValue('OK'),
    del:   jest.fn().mockResolvedValue(1),
    lPush: jest.fn().mockResolvedValue('OK'),
    hSet:  jest.fn().mockResolvedValue('OK'),
    hGet:  jest.fn().mockResolvedValue('0'),
    incr:  jest.fn().mockResolvedValue(1),
    zAdd:  jest.fn().mockResolvedValue(1),
    hIncrBy: jest.fn().mockResolvedValue(1)
  }
}))

jest.mock('../src/worker/jobProcessor.js', () => ({
  processJob: jest.fn()
}))

import { processOneJob } from '../src/worker/worker.js'
import { processJob }    from '../src/worker/jobProcessor.js'
import { client }        from '../src/queue/redisClient.js'

const job = { id: 'job-1', payload: { type: 'send_email', priority: 'high' } }
beforeEach(() => {
  jest.clearAllMocks()
  client.set.mockResolvedValue('OK')   // default: lock is free
})
test('job succeeds → status set to completed', async () => {
  processJob.mockResolvedValue()    // succeeds

  await processOneJob(job)

  expect(client.hSet).toHaveBeenCalledWith('job:job-1', 'status', 'completed')
})
beforeEach(() => {
  jest.clearAllMocks()
  client.set.mockResolvedValue('OK')   // default: lock is free
})
test('job skipped when lock already taken', async () => {
  client.set.mockResolvedValue(null)   // null = already locked

  const result = await processOneJob(job)

  expect(result).toBe('skipped')
  expect(processJob).not.toHaveBeenCalled()
})
beforeEach(() => {
  jest.clearAllMocks()
  client.set.mockResolvedValue('OK')   // default: lock is free
})
test('job fails with retries=0 → pushed to delayed queue', async () => {
  processJob.mockRejectedValue(new Error('failed'))
  client.hGet.mockResolvedValue('0')   // retries = 0

  await processOneJob(job)

  expect(client.zAdd).toHaveBeenCalled()   // went to delayed queue
  expect(client.lPush).not.toHaveBeenCalledWith('job:dlq', expect.any(String))
})
beforeEach(() => {
  jest.clearAllMocks()
  client.set.mockResolvedValue('OK')   // default: lock is free
})
test('job fails with retries=3 → moved to DLQ', async () => {
  processJob.mockRejectedValue(new Error('failed'))
  client.hGet.mockResolvedValue('3')   // retries = 3

  await processOneJob(job)

  expect(client.lPush).toHaveBeenCalledWith('job:dlq', JSON.stringify(job))
  expect(client.hSet).toHaveBeenCalledWith('job:job-1', 'status', 'failed')
})
