jest.mock('../src/queue/redisClient.js', () => ({
  client: {
    lPush: jest.fn().mockResolvedValue('OK'),
    hSet:  jest.fn().mockResolvedValue('OK'),
    hGet:  jest.fn().mockResolvedValue('0'),
    hGetAll: jest.fn().mockResolvedValue({ status: 'pending' }),
    zAdd:  jest.fn().mockResolvedValue(1),
    incr:  jest.fn().mockResolvedValue(1),
  }
}))

import { pushJob, updateJobStatus, getRetries, pushDelayedJob } from '../src/queue/jobQueue.js'
import { client } from '../src/queue/redisClient.js'

const job = { id: 'abc-123', status: 'pending' }

test('pushJob with high priority pushes to high queue', async () => {
  await pushJob(job, 'high')
  expect(client.lPush).toHaveBeenCalledWith('job:queue:high', JSON.stringify(job))
})

test('pushJob with low priority pushes to low queue', async () => {
  await pushJob(job, 'low')
  expect(client.lPush).toHaveBeenCalledWith('job:queue:low', JSON.stringify(job))
})

test('updateJobStatus sets correct status', async () => {
  await updateJobStatus('abc-123', 'completed')
  expect(client.hSet).toHaveBeenCalledWith('job:abc-123', 'status', 'completed')
})

test('getRetries returns 0 when no retries exist', async () => {
  client.hGet.mockResolvedValue(null)
  const retries = await getRetries('abc-123')
  expect(retries).toBe(0)
})

test('pushDelayedJob calls zAdd with a future timestamp', async () => {
  const before = Date.now()
  await pushDelayedJob(job, 2000)
  const after = Date.now()

  const callArgs = client.zAdd.mock.calls[0][1]  // { score, value }
  expect(callArgs.score).toBeGreaterThanOrEqual(before + 2000)
  expect(callArgs.score).toBeLessThanOrEqual(after + 2000)
})
