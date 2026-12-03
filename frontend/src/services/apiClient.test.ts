import { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios'
import { apiClient, ApiError, toApiError } from './apiClient'

function axiosErrorWith(status: number, data: unknown): AxiosError {
  const config = { headers: new AxiosHeaders() }
  const response = { status, data, statusText: '', headers: {}, config } as AxiosResponse
  return new AxiosError('Request failed', 'ERR_BAD_RESPONSE', config, null, response)
}

describe('apiClient configuration', () => {
  it('uses same-origin /api with cookies and Django CSRF names', () => {
    expect(apiClient.defaults.baseURL).toBe('/api')
    expect(apiClient.defaults.withCredentials).toBe(true)
    expect(apiClient.defaults.xsrfCookieName).toBe('csrftoken')
    expect(apiClient.defaults.xsrfHeaderName).toBe('X-CSRFToken')
  })
})

describe('toApiError', () => {
  it('maps the backend error envelope, including field errors', () => {
    const error = toApiError(
      axiosErrorWith(400, {
        error: { code: 'invalid', message: 'Some of the submitted data is invalid.', fields: { email: ['Required.'] } },
      }),
    )

    expect(error).toBeInstanceOf(ApiError)
    expect(error.status).toBe(400)
    expect(error.code).toBe('invalid')
    expect(error.fields).toEqual({ email: ['Required.'] })
  })

  it('reports a network error when there is no response', () => {
    const error = toApiError(new AxiosError('Network Error', 'ERR_NETWORK'))

    expect(error.status).toBeNull()
    expect(error.code).toBe('network_error')
  })

  it('handles responses that are not in the error envelope', () => {
    const error = toApiError(axiosErrorWith(502, '<html>Bad gateway</html>'))

    expect(error.status).toBe(502)
    expect(error.code).toBe('unexpected_response')
  })

  it('wraps unknown errors', () => {
    expect(toApiError(new Error('boom')).code).toBe('unknown')
  })
})
