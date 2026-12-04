import test from 'node:test';
import assert from 'node:assert/strict';
import {applyDepartmentInterior,createDepartmentInterior,DEPARTMENT_INTERIOR_FORMATS,type DepartmentInteriorFormat} from '../shared/department-interiors';
import {ACTIVITIES,BEDS,FURNITURE,ROOMS,SEATS,type OfficeRoom} from '../shared/world';

test('shared amenity defaults retain existing Social Media interaction identities and personal décor',()=>{
  const store={furniture:structuredClone(FURNITURE),seats:structuredClone(SEATS),beds:structuredClone(BEDS),activities:structuredClone(ACTIVITIES)};
  const seatIds=store.seats.map(s=>s.id).sort(),bedIds=store.beds.map(b=>b.id).sort(),activityIds=store.activities.map(a=>a.id).sort();
  const personalized=store.furniture.find(f=>f.room==='operations'&&f.kind==='motorcycle');
  for(const format of Object.keys(DEPARTMENT_INTERIOR_FORMATS) as DepartmentInteriorFormat[]){
    const room=ROOMS.find(r=>r.id===DEPARTMENT_INTERIOR_FORMATS[format].sourceRoom)!;
    applyDepartmentInterior(format,room,store);
  }
  assert.deepEqual(store.seats.map(s=>s.id).sort(),seatIds);
  assert.deepEqual(store.beds.map(b=>b.id).sort(),bedIds);
  assert.deepEqual(store.activities.map(a=>a.id).sort(),activityIds);
  assert.deepEqual(store.furniture.find(f=>f.id===personalized?.id),personalized);
  assert.equal(new Set(store.furniture.map(f=>f.id)).size,store.furniture.length);
  for(const bed of store.beds)assert.ok(store.furniture.some(f=>f.id===bed.id&&f.kind==='bed'));
});

test('future department rooms inherit the same formats at their own floor-plan positions',()=>{
  for(const format of Object.keys(DEPARTMENT_INTERIOR_FORMATS) as DepartmentInteriorFormat[]){
    const source=ROOMS.find(r=>r.id===DEPARTMENT_INTERIOR_FORMATS[format].sourceRoom)!;
    const destination:OfficeRoom={...source,id:`future-${format}`,x:source.x+83,z:source.z-47};
    const a=createDepartmentInterior(format,source),b=createDepartmentInterior(format,destination);
    assert.equal(a.furniture.length,b.furniture.length);
    for(const [i,f] of b.furniture.entries()){
      assert.equal(f.room,destination.id);
      assert.ok(Math.abs(f.x-a.furniture[i].x-83)<1e-8);
      assert.ok(Math.abs(f.z-a.furniture[i].z+47)<1e-8);
    }
    for(const [i,bed] of b.beds.entries()){
      assert.ok(Math.abs((bed.x-bed.exit.x)-(a.beds[i].x-a.beds[i].exit.x))<1e-8);
      assert.ok(Math.abs((bed.z-bed.exit.z)-(a.beds[i].z-a.beds[i].exit.z))<1e-8);
    }
    assert.equal(b.seats.length,a.seats.length);
  }
});

test('room templates reject footprints too small for their circulation and seating',()=>{
  const source=ROOMS.find(r=>r.id==='pantry')!;
  assert.throws(()=>createDepartmentInterior('pantry',{...source,w:8}),/needs at least 12.5 × 10/);
  // The standard pantry and the compact one both seat 24 at six tables.
  for(const [w,d] of [[14,16],[12.5,10]])assert.equal(createDepartmentInterior('pantry',{...source,w,d}).seats.length,24);
});
