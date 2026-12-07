const db=require('../config/db');
const {report}=require('../controllers/analyticsController');
const {basicReport}=require('../controllers/aggregateAnalytics');
async function run(){
  const {rows}=await db.query(`SELECT current_database() database_name, to_regclass('public.analytics_visitors') visitors,to_regclass('public.analytics_sessions') sessions,to_regclass('public.analytics_events') events,to_regclass('public.analytics_hourly_counts') hourly_counts`);
  console.log('Connected database and tables:',rows[0]);
  let failed=false;
  for(const [name,handler] of [['Detailed',report],['Basic',basicReport]]){
    const result={code:200,status(n){this.code=n;return this;},set(){return this;},json(body){this.body=body;return this;}};
    await handler({query:{days:'7'}},result);
    const errors=result.body?.failures||[];
    if(result.code!==200||errors.length){failed=true;console.error(name,'report needs attention:',result.code,errors,result.body?.error||'See SQL error above.');}
    else console.log(name,'report OK');
  }
  return failed?1:0;
}
run().then(code=>process.exit(code)).catch(e=>{console.error('Analytics check failed:',e.code,e.message);process.exit(1);});
