import crown from '../assets/crown_yellow.png'
import styles from './Logo.module.css'

export default function Logo() {
  return (
    <span className={styles.logo}>
      <img className={styles.crown} src={crown} alt="" />
      BriListens
    </span>
  )
}