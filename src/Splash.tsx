import styles from "./Splash.module.css"

type Action = { label: string; onClick: () => void }

type Props = {
  message: string
  actions?: Action[]
}

/** Boot, loading and unreachable-document states share one plain screen. */
export function Splash({ message, actions = [] }: Props) {
  return (
    <div className={styles.splash}>
      <p className={styles.message}>{message}</p>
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
    </div>
  )
}
