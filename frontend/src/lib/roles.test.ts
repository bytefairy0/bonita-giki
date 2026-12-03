import { canRoleOpen, postLoginPath, roleMeta, safeRedirectPath } from './roles'

describe('safeRedirectPath', () => {
  it.each(['/student', '/warden?tab=pending', '/doctor/requests'])('accepts in-app path %s', (path) => {
    expect(safeRedirectPath(path)).toBe(path)
  })

  it.each([
    ['empty', ''],
    ['missing', null],
    ['absolute URL', 'https://evil.example/x'],
    ['protocol-relative', '//evil.example'],
    ['backslash trick', '/\\evil.example'],
    ['javascript URL', 'javascript:alert(1)'],
    ['relative path', 'student'],
    ['login loop', '/login?next=/login'],
  ])('rejects %s', (_label, value) => {
    expect(safeRedirectPath(value)).toBeNull()
  })
})

describe('canRoleOpen', () => {
  it('allows a role its own section and sub-pages', () => {
    expect(canRoleOpen('STUDENT', '/student')).toBe(true)
    expect(canRoleOpen('STUDENT', '/student/exits')).toBe(true)
  })

  it('rejects other sections and look-alike prefixes', () => {
    expect(canRoleOpen('STUDENT', '/warden')).toBe(false)
    expect(canRoleOpen('STUDENT', '/students-admin')).toBe(false)
    expect(canRoleOpen('ADMIN', '/admin/')).toBe(false) // Django admin is not an SPA route
  })

  it('gives every role a distinct home', () => {
    const homes = Object.values(roleMeta).map((meta) => meta.homePath)
    expect(new Set(homes).size).toBe(homes.length)
  })
})

describe('postLoginPath', () => {
  it('honours a safe deep link in the role’s own section', () => {
    expect(postLoginPath('STUDENT', '/student/exits/12')).toBe('/student/exits/12')
  })

  it('falls back to home for unsafe or other-role targets', () => {
    expect(postLoginPath('STUDENT', '/warden/requests')).toBe('/student')
    expect(postLoginPath('STUDENT', '//evil.example')).toBe('/student')
    expect(postLoginPath('WARDEN', null)).toBe('/warden')
  })
})
