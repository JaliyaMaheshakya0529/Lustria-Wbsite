import { Component, createContext, useContext, useEffect, useState } from 'react'

const RetryContext = createContext(() => {})

function CatalogueUnavailable({ retry }) {
  return (
    <div className="catalogue-unavailable">
      <p role="status">Jewellery is temporarily unavailable.</p>
      <button type="button" className="btn-primary" onClick={retry}>Try again</button>
    </div>
  )
}

export function CatalogueLoading({ children }) {
  const retry = useContext(RetryContext)
  const [timedOut, setTimedOut] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setTimedOut(true), 8000)
    return () => clearTimeout(timer)
  }, [])
  return timedOut ? <CatalogueUnavailable retry={retry} /> : children
}

export class CatalogueBoundary extends Component {
  state = { failed: false, attempt: 0 }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  retry = () => this.setState(({ attempt }) => ({ failed: false, attempt: attempt + 1 }))

  render() {
    if (this.state.failed) return <CatalogueUnavailable retry={this.retry} />
    return (
      <RetryContext.Provider value={this.retry} key={this.state.attempt}>
        {this.props.children}
      </RetryContext.Provider>
    )
  }
}
