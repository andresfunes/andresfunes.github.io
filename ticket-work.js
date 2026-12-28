// Educational 32-bit sampler (Mulberry32 mixing step). Not a cryptographic primitive.
function ticketScore(seed, n) {
  let t = (seed + Math.imul(n, 0x6D2B79F5)) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return (t ^ (t >>> 14)) >>> 0;
}

if (typeof document === 'undefined') {
  self.onmessage = ({data:{seed,bits}}) => {
    const limit = 2 ** (32-bits);
    const start = performance.now();
    let last = start;
    for (let n=1; n<=2**30; n++) {
      if (ticketScore(seed,n)<limit) {
        postMessage({n,ms:performance.now()-start,done:true});
        return;
      }
      if ((n & 65535)===0) {
        const now = performance.now();
        if (now-start>8000) break;
        if (now-last>90) {
          postMessage({n,ms:now-start});
          last=now;
        }
      }
    }
    postMessage({expired:true});
  };
}
