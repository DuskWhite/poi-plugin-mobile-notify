const assert = require('assert')

const {
  AUTH_METHOD_BASIC,
  AUTH_METHOD_NONE,
  AUTH_METHOD_TOKEN,
  buildNtfyAuthorizationHeader,
} = require('../lib/ntfy-auth')

assert.strictEqual(buildNtfyAuthorizationHeader({
  method: AUTH_METHOD_NONE,
  username: 'alice',
  password: 'secret',
  token: 'tk_secret',
}), null)

assert.strictEqual(buildNtfyAuthorizationHeader({
  method: AUTH_METHOD_BASIC,
  username: 'alice',
  password: 'secret',
}), 'Basic YWxpY2U6c2VjcmV0')

assert.strictEqual(buildNtfyAuthorizationHeader({
  method: AUTH_METHOD_BASIC,
  username: 'alice',
  password: '',
}), null)

assert.strictEqual(buildNtfyAuthorizationHeader({
  method: AUTH_METHOD_TOKEN,
  token: 'tk_secret',
}), 'Bearer tk_secret')

assert.strictEqual(buildNtfyAuthorizationHeader({
  method: AUTH_METHOD_TOKEN,
  token: '   ',
}), null)

console.log('ntfy auth tests passed')
