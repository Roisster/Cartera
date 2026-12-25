/* Worker local: no red de datos ni acceso al almacenamiento de cartera. */
importScripts('./xp-channel-cache.js?v=1','./xp-channel-visual.js?v=2');
self.onmessage=e=>{try{self.postMessage({ok:true,timeline:self.XpChannelVisual.build(e.data.prices,{seed:e.data.seed||null})})}catch(err){self.postMessage({ok:false,error:String(err)})}};
