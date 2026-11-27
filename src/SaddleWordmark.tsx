export function SaddleWordmark({hero = false}: {hero?: boolean}) {
  return <span className={hero ? 'brand-wordmark hero-wordmark' : 'brand-wordmark'}>
    <img src="/images/saddle-up-wordmark.png" alt="Saddle Up" width="2172" height="724"/>
    <span className="brand-school">School</span>
  </span>;
}
