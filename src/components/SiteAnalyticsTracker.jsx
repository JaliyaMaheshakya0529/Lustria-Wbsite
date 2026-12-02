import { useEffect, useRef } from 'react'
import { useMutation } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { getSessionId } from '../hooks/useInquiryTracking'
import { storefrontEvent } from '../utils/storefrontAnalytics'

export default function SiteAnalyticsTracker({ path }) {
  const recordPageView = useMutation(api.analytics.recordPageView)
  const lastPath = useRef(null)
  useEffect(() => {
    if (!path || path === lastPath.current) return
    lastPath.current = path
    storefrontEvent('page_view', 'PageView', { page_path: path })
    const sessionId = getSessionId()
    if (sessionId) recordPageView({ path, sessionId }).catch(() => {})
  }, [path, recordPageView])
  return null
}
