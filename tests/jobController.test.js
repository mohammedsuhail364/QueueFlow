jest.mock('../src/queue/redisClient.js', () => ({
  client: {
    lPush:  jest.fn().mockResolvedValue('OK'),
    hSet:   jest.fn().mockResolvedValue('OK'),
    hGetAll: jest.fn().mockResolvedValue({ status: 'pending', retries: '0' }),
    lLen:   jest.fn().mockResolvedValue(2),
    get:    jest.fn().mockResolvedValue('5'),
    incr:   jest.fn().mockResolvedValue(1),
  }
}))

import request from 'supertest'
import { app } from '../src/api/server.js'

test('POST /jobs returns 201 with an id', async () => {
  const res = await request(app)
    .post('/jobs')
    .send({ type: 'send_email', priority: 'high', data: {} })

  expect(res.status).toBe(201)
  expect(res.body.success).toBe(true)
  expect(res.body.id).toBeDefined()
})

test('GET /jobs/:id returns the job when found', async () => {
  const res = await request(app).get('/jobs/some-id')

  expect(res.status).toBe(200)
  expect(res.body.success).toBe(true)
  expect(res.body.job).toHaveProperty('status')
})

test('GET /jobs/:id returns 404 when job not found', async () => {
  const { client } = await import('../src/queue/redisClient.js')
  client.hGetAll.mockResolvedValue({})   // empty object = not found

  const res = await request(app).get('/jobs/nonexistent-id')
  expect(res.status).toBe(404)
})

test('GET /jobs/stats returns correct shape', async () => {
  const res = await request(app).get('/jobs/stats')

  expect(res.status).toBe(200)
  expect(res.body).toHaveProperty('pending')
  expect(res.body).toHaveProperty('completed')
  expect(res.body).toHaveProperty('failed')
  expect(res.body).toHaveProperty('dlq')
})
