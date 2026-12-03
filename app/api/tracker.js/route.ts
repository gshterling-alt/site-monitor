import { NextRequest, NextResponse } from 'next/server'
import { getConfig } from '@/lib/store'

// Serves a dynamic JS tracker that embeds the monitor URL + API key
export async function GET(req: NextRequest) {
  const { apiKey } = getConfig()
  const origin = new URL(req.url).origin

  const script = `(function(){
  var M='${origin}';
  var K='${apiKey}';
  function track(){
    fetch(M+'/api/log-visit',{
      method:'POST',
      keepalive:true,
      headers:{'Content-Type':'application/json','x-api-key':K},
      body:JSON.stringify({path:location.pathname,userAgent:navigator.userAgent,site:location.origin})
    }).catch(function(){});
  }
  if(document.readyState==='complete')track();
  else window.addEventListener('load',track);
})();`

  return new NextResponse(script, {
    headers: {
      'Content-Type': 'application/javascript',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-store',
    },
  })
}
