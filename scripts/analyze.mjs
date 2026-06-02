import https from 'https';

https.get('https://pindou.danzaii.cn/assets/index-BV5fcTsr.js', (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    // Find what happens inside the 'if' block:
    const m = data.match(/if\(ze\.grid&&\(ze\.gridSize\|\|ze\.gridWidth\)\)[^{]*\{.{0,400}/g);
    console.log("If block:", m);
  });
});
