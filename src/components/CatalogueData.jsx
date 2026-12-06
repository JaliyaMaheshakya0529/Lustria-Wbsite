import { Component, createContext, useContext, useEffect, useState } from 'react'
import usePageMetadata from '../hooks/usePageMetadata'

const RetryContext = createContext(() => {})

function CatalogueUnavailable({ retry, pageTitle, metadata }) {
  usePageMetadata(metadata)
  const Heading = pageTitle ? 'h1' : 'h2'
  return (
    <div className={`catalogue-unavailable${pageTitle ? ' catalogue-unavailable--page' : ''}`}>
      <div className="catalogue-unavailable-panel">
        <Heading>{pageTitle || 'Something went wrong'}</Heading>
        <p role="status">We couldn’t load these pieces. Check your connection or try again in a moment.</p>
        <button type="button" className="btn-primary" onClick={retry}>Try again</button>
      </div>
    </div>
  )
}

export function CatalogueLoading({ children, pageTitle, metadata }) {
  const retry = useContext(RetryContext)
  const [timedOut, setTimedOut] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setTimedOut(true), 8000)
    return () => clearTimeout(timer)
  }, [])
  return timedOut ? <CatalogueUnavailable retry={retry} pageTitle={pageTitle} metadata={metadata} /> : children
}

export class CatalogueBoundary extends Component {
  state = { failed: false, attempt: 0 }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  retry = () => this.setState(({ attempt }) => ({ failed: false, attempt: attempt + 1 }))

  render() {
    if (this.state.failed) {
      if (this.props.fallback !== undefined) return this.props.fallback
      return <CatalogueUnavailable retry={this.retry} pageTitle={this.props.pageTitle} metadata={this.props.metadata} />
    }
    return (
      <RetryContext.Provider value={this.retry} key={this.state.attempt}>
        {this.props.children}
      </RetryContext.Provider>
    )
  }
}
