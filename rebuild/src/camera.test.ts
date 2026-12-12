import {it,expect} from 'vitest';import {cameraView,screenToWorld,townZoom,WORLD} from './camera';
it('fills portrait while clamping to enlarged world',()=>{const v=cameraView(390,844,-5000,-5000);expect(v.zoom).toBeCloseTo(844/600);expect(v.x).toBeCloseTo(WORLD.x0+390/v.zoom/2);expect(v.y).toBeCloseTo(WORLD.y0+844/v.zoom/2);});
it('tracks player beyond old 800x600 bounds',()=>{const v=cameraView(844,390,1200,900);expect(v.x).toBeCloseTo(1200);expect(v.y).toBeCloseTo(900);});
it('screen direction maps to world under camera rotation',()=>{const up=screenToWorld({x:0,y:-1},Math.PI/2);expect(up.x).toBeCloseTo(1);expect(up.y).toBeCloseTo(0);const right=screenToWorld({x:1,y:0},Math.PI);expect(right.x).toBeCloseTo(-1);});
it('town default zoom makes 36px character about 1/8 screen height',()=>{for(const h of [844,390,800])expect(36*townZoom(h)/h).toBeCloseTo(1/8,3);});
