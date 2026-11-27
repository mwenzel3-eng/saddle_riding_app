import {seasonStandings} from './milestones';
import type {ShowResult} from './stableData';

export function SeasonPoints({rows}:{rows:ShowResult[]}) {
 const seasons=seasonStandings(rows);
 const format=new Intl.NumberFormat(undefined,{maximumFractionDigits:2});
 return <aside className="panel season-points" aria-label="Season points">
  <h3>Season points</h3>
  {!seasons.length&&<p className="muted">Add a season and points to a show result to see your totals here.</p>}
  {seasons.map(season=><section key={season.label}>
   <div className="season-points-row"><h4>{season.label}</h4><strong>{format.format(season.points)} pts</strong></div>
   <ul>{season.shows.map(show=><li key={show.key} className="season-points-row">
    <div>{show.name}<div className="small muted"><time dateTime={show.date}>{new Date(show.date+'T12:00:00').toLocaleDateString()}</time>{show.venue&&` · ${show.venue}`}</div></div>
    <span>{format.format(show.points)} pts</span>
   </li>)}</ul>
  </section>)}
 </aside>;
}
