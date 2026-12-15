// Connections are judged on completed moves. The ledger belongs to one
// Free Play run, so remounting and resetting a combo cannot farm a pair.
window.connectionBonus=function(links,app,time,pass,move,result){
  const id=move.id;
  const previous=links.previous;
  const clean=id && move.scored && move.success && move.clean && !move.repeat &&
    !move.fall && !move.recovery && !result?.downgraded && !result?.lost &&
    !result?.recovery && !result?.shortCast && !result?.shortTurn;

  // A pump can bridge two skills. It cannot finish a pair, refresh its
  // timer or give a player points for holding the stick through giants.
  if(move.automatic && !move.fall){
    if(clean && (id==='hbGiant' || app==='pommel') &&
       (!previous || previous.pass!==pass || time-previous.time>8)){
      links.previous={id,pass,time};
    }
    return 0;
  }
  links.previous=null;
  if(!clean)return 0;

  let key,hard=false;
  if(app==='vault'){
    // Separate runs never link. Judge the board → table → flight sequence
    // of this vault, including the power and the actual second flight.
    if(!pass || pass.salto!==id || !pass.boardGraded || !pass.tableGraded ||
       !(pass.bq>=.8 && pass.tq>=.8 && pass.speedK>=.7))return 0;
    key=id;
    hard=pass.bq===1 && pass.tq===1 && (pass.roVault || result?.bonusTwist || Math.abs(result?.saltos||0)>=2);
  }else{
    if(app==='floor'){
      // The engine marks a continuous rebound only when the next skill has
      // caught the landing. Two independent jumps never make a connection.
      if(result?.landing==='rebound')links.previous={id,time};
      if(!previous || time-previous.time>5 ||
          !(result?.saltos || /handspring|aerial|roundoff/i.test(id)))return 0;
      hard=Math.abs(result?.saltos)>=2 || Math.abs(result?.twists)>=1;
    }else{
      if(!pass?.live)return 0;
      if(pass.salto!==id)links.previous={id,pass,time};
      if(!previous || previous.pass!==pass || time-previous.time>(app==='pommel'?10:8))return 0;
      // Basic step-offs still keep their ordinary finish score.
      if(id==='pbDismount')return 0;
      hard=/Triple|Double|FullIn|OneArm|Transfer|Helicopter|Stalder|Endo|Pirouette|Gienger|Tkatchev|FrontLever|RearLever|Kovacs|Diamidov|^phPress$|^rgStar$/.test(id) ||
        /^(hbTkatchev|hbGienger|hbKovacs|hbTriple)$/.test(previous.id);
    }
    if(previous.id===id || previous.time>=time)return 0;
    key=previous.id+'>'+id;
  }
  const paid=links.paid ||= new Set();
  if(paid.has(key))return 0;
  paid.add(key);
  return hard?200:100;
};
