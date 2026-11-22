import { useEffect } from 'react'
import { useMutation } from 'convex/react'
import { api } from '../../convex/_generated/api'

import { getSessionId } from '../hooks/useInquiryTracking'

export default function SiteAnalyticsTracker({ path }) {
  const recordPageView = useMutation(api.analytics.recordPageView)
  useEffect(() => {
    if (!path) return
    const sessionId = getSessionId()
    if (sessionId) recordPageView({ path, sessionId }).catch(() => {})
  }, [path, recordPageView])
  return null
}
