import { processJob } from '../src/worker/jobProcessor.js'

test('send_email job does not throw', async () => {
  const job = { payload: { type: 'send_email' } }
  await expect(processJob(job)).resolves.not.toThrow()
})

test('unknown job type does not throw', async () => {
  const job = { payload: { type: 'unknown_xyz' } }
  await expect(processJob(job)).resolves.not.toThrow()
})

test('job with no type does not throw', async () => {
  const job = { payload: {} }
  await expect(processJob(job)).resolves.not.toThrow()
})
