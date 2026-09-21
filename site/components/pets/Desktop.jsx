import Mark from '@/components/ui/Mark';
import Sprite from './Sprite';
import styles from './Desktop.module.css';

/**
 * A little photograph of somebody's screen: wallpaper, a taskbar, the paw in
 * the tray, the control panel in its corner - and three pets getting on with
 * it. The cat paces the taskbar, the spider hangs off the top edge on a thread
 * that sways, the butterfly drifts about.
 *
 * Everything here is CSS; the pets are the app's own sprite sheets.
 */
export default function Desktop({ className = '' }) {
  return (
    <div className={`${styles.screen} ${className}`} aria-label="Toon running on a desktop" role="img">
      <div className={styles.wall} />

      {/* Hanging off the top of the screen, like a real one would. */}
      <div className={styles.thread}>
        <span className={styles.silk} />
        <Sprite pet="spider" animation="idle" size={54} className={styles.spider} />
      </div>

      <div className={styles.flutter}>
        <Sprite pet="butterfly" animation="walk" size={58} />
      </div>

      <div className={styles.pacer}>
        <div className={styles.about}>
          <Sprite pet="cat" animation="walk" size={62} />
        </div>
      </div>

      <div className={styles.dog}>
        <Sprite pet="dog" animation="sleep" size={58} />
      </div>

      {/* The control panel, roughly where the real one sits. */}
      <div className={styles.panel}>
        <span className={styles.panelBar} />
        <span className={styles.panelBar} />
        <span className={styles.panelBar} />
      </div>

      <div className={styles.taskbar}>
        <span className={styles.start} />
        <span className={styles.tray}>
          <Mark size={15} />
        </span>
      </div>
    </div>
  );
}
