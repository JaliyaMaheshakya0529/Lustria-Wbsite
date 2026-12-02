import { useMutation } from 'convex/react'
import { storefrontEvent } from '../utils/storefrontAnalytics'
import { api } from '../../convex/_generated/api'

const SESSION_KEY = 'lustria-analytics-session'
export function getSessionId() {
  try {
    let id = sessionStorage.getItem(SESSION_KEY)
    if (!id) {
      id = crypto.randomUUID().replace(/-/g, '')
      sessionStorage.setItem(SESSION_KEY, id)
    }
    return id
  } catch { return null }
}

export function useInquiryTracking() {
  const record = useMutation(api.analytics.recordPageView)
  return kind => {
    storefrontEvent('inquiry_click', 'Contact', { inquiry_type: kind })
    const sessionId = getSessionId()
    if (sessionId) return record({path: '/inquiry/' + kind, sessionId}).catch(() => {})
  }
}

