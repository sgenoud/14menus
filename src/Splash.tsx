import styles from "./Splash.module.css"

type Action = { label: string; onClick: () => void }

type Props = {
  title?: string
  message: string
  actions?: Action[]
  error?: string
}

/** Boot, loading and document upgrade states share one plain screen. */
export function Splash({ title, message, actions = [], error }: Props) {
  return (
    <main className={styles.splash}>
      {title && <h1>{title}</h1>}
      <div className={styles.message}>
        <p>{message}</p>
        <p className={styles.error} role="alert">{error}</p>
      </div>
      {actions.length > 0 && (
        <div className={styles.actions}>
          {actions.map(({ label, onClick }, index) => (
            <button
              key={label}
              type="button"
              className={index === 0 ? styles.primary : styles.secondary}
              onClick={onClick}
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </main>
  )
}
