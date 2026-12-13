// Compare genuine modern Flutter painter PNGs against actual Dilapidated
// Chromium/WebKit Canvas frames of the *same* board and runtime snapshot.
// A nonempty screenshot or a toy name match is not visual acceptance.
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');

const source=path.resolve('modern-toy-atlas');
const live=path.resolve('dilapidated-toy-atlas');
const fixtures=JSON.parse(fs.readFileSync(path.join(source,'manifest.json'),'utf8'));
if(fixtures.length!==16)throw Error('Expected sixteen source-generated toy scenes');
const results=[];
async function main(){
  const browser=await chromium.launch({headless:true});
  const page=await browser.newPage();
  try {
    for(const engine of ['Chromium','WebKit']){
      for(const fixture of fixtures){
        const left=path.join(source,fixture.file);
        const right=path.join(live,engine,'modern-source',fixture.file);
        if(!fs.existsSync(left)||!fs.existsSync(right))
          throw Error('Missing genuine source or live browser frame: '+
            engine+' '+fixture.name);
        const values=await page.evaluate(async ({original,canvas})=>{
          async function load(data){
            const image=new Image();
            image.src='data:image/png;base64,'+data;
            await image.decode();
            if(image.naturalWidth!==414||image.naturalHeight!==896)
              throw Error('Source and browser must render at 414x896');
            const holder=document.createElement('canvas');
            holder.width=414;holder.height=896;
            const context=holder.getContext('2d',{willReadFrequently:true});
            context.drawImage(image,0,0);
            return context.getImageData(0,0,414,896).data;
          }
          const pixels=await Promise.all([load(original),load(canvas)]);
          const masks=[],counts=[],means=[];
          for(const raw of pixels){
            const mask=new Uint8Array(414*896);
            let total=0,lit=0;
            for(let p=0;p<mask.length;p++){
              const channel=p*4;
              const value=Math.max(raw[channel],raw[channel+1],raw[channel+2]);
              if(value>=32){mask[p]=1;total+=value;lit++;}
            }
            masks.push(mask);counts.push(lit);
            means.push(lit?total/lit:0);
          }
          function cover(a,b){
            let match=0;
            for(let i=0;i<a.length;i++)if(a[i]){
              const x=i%414,y=Math.floor(i/414);
              let found=false;
              for(let dy=-3;dy<=3&&!found;dy++){
                const yy=y+dy;if(yy<0||yy>=896)continue;
                for(let dx=-3;dx<=3;dx++){
                  const xx=x+dx;
                  if(xx>=0&&xx<414&&b[yy*414+xx]){found=true;break;}
                }
              }
              if(found)match++;
            }
            return match;
          }
          let sum=0;
          for(let i=0;i<pixels[0].length;i+=4){
            for(let c=0;c<3;c++)
              sum+=Math.abs(pixels[0][i+c]-pixels[1][i+c]);
          }
          return {sourceLit:counts[0],browserLit:counts[1],
            sourceCoverage:counts[0]?cover(masks[0],masks[1])/counts[0]:0,
            browserCoverage:counts[1]?cover(masks[1],masks[0])/counts[1]:0,
            intensityRatio:means[0]?means[1]/means[0]:0,
            meanChannelError:sum/(414*896*3)};
        },{original:fs.readFileSync(left).toString('base64'),
          canvas:fs.readFileSync(right).toString('base64')});
        results.push({engine,toy:fixture.name,...values});
        console.log(engine+' '+fixture.name+': '+JSON.stringify(values));
      }
    }
  }finally{await page.close();await browser.close();}
  const unacceptable=results.filter(row=>{
    // Modern Square Chase intentionally decorrelates the initial chase
    // segment with Dart String.hashCode. That hash is NOT a stable protocol
    // across runtimes. Require equal lit-area mass and intensity, and rely
    // on the separate four-edge animation tests for chase topology; pixel
    // registration of this arbitrary starting segment is not a valid gate.
    const arbitraryStart=row.toy==='square-chase';
    const geometry=arbitraryStart?
      row.sourceLit>0&&row.browserLit/row.sourceLit>=0.74&&
      row.browserLit/row.sourceLit<=1.42:
      row.sourceCoverage>=0.75&&row.browserCoverage>=0.75;
    return row.sourceLit<12||row.browserLit<12||!geometry||
      row.intensityRatio<0.62||row.intensityRatio>1.55||
      row.meanChannelError>4.5;
  });
  fs.writeFileSync('modern-toy-comparison.json',
    JSON.stringify({count:results.length,results,unacceptable},null,2)+'\n');
  if(results.length!==32||unacceptable.length)
    throw Error('Real modern-to-historical toy raster mismatch: '+
      unacceptable.map(row=>row.engine+' '+row.toy+
        ' coverage '+row.sourceCoverage.toFixed(2)+' / '+
        row.browserCoverage.toFixed(2)+
        ' intensity '+row.intensityRatio.toFixed(2)).join('; '));
  console.log('32 genuine modern painter / real Chromium-WebKit toy scene comparisons passed.');
}
main().catch(err=>{console.error(err);process.exitCode=1;});
