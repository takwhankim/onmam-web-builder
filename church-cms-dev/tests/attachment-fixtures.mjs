import {readFileSync} from 'node:fs';
export const png=readFileSync(new URL('../fixture-assets/panel-1.png',import.meta.url));
export function fixturePdf(extra=''){
 const chunks=['%PDF-1.4\n'];const offsets=[0];const objs=['<< /Type /Catalog /Pages 2 0 R '+extra+' >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Resources << >> /Contents 4 0 R >>','<< /Length 0 >>\nstream\n\nendstream'];
 for(let i=0;i<objs.length;i++){offsets.push(Buffer.byteLength(chunks.join('')));chunks.push((i+1)+' 0 obj\n'+objs[i]+'\nendobj\n')}
 const x=Buffer.byteLength(chunks.join(''));chunks.push('xref\n0 5\n0000000000 65535 f \n'+offsets.slice(1).map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n'+x+'\n%%EOF\n');return Buffer.from(chunks.join(''))
}
export const pdf=fixturePdf();
