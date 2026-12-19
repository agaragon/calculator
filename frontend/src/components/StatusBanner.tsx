interface StatusBannerProps {
  message: string
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** Shows why the last calculation failed. */
export function StatusBanner({ message }: StatusBannerProps) {
  return (
    <div className="banner" role="alert">
      <svg className="banner__icon" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 3 2 21h20L12 3Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M12 10v5M12 18v.01" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
      <div>
        <p className="banner__title">Couldn't calculate</p>
        <p className="banner__message">{capitalize(message)}</p>
      </div>
    </div>
  )
}
