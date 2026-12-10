import "./home-sky.css";

/**
 * Background for the new home screen: a soft pale-blue sky with a faint glow (pure CSS, no image).
 * Render it once behind the home content: <HomeSky />. It covers the screen and ignores taps.
 * Moving cloud layers are added here too, so screens only ever place this one component.
 */
export function HomeSky() {
  return <div className="home-sky" aria-hidden="true" />;
}
