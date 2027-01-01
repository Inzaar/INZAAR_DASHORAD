import {test} from 'node:test';
import assert from 'node:assert/strict';
import {formatLastLogin,lastLoginDate} from '../src/lib/lastLogin.js';
const now=Date.parse('2027-01-01T12:00:00Z');
const ago=ms=>new Date(now-ms).toISOString();
test('Recent login labels use singular and plural minutes and hours',()=>{
  for(const [age,text] of [[0,'Just now'],[60000,'1 minute ago'],[120000,'2 minutes ago'],[3600000,'1 hour ago'],[7200000,'2 hours ago'],[86400000-1,'23 hours ago']]) assert.equal(formatLastLogin(ago(age),now),text);
});
test('At exactly 24 hours the label changes to the actual date',()=>{
  assert.equal(formatLastLogin(ago(86400000),now),new Date(now-86400000).toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'}));
});
test('Missing or invalid history is not reported as Never or an invented date',()=>{
  for(const value of [null,undefined,'','Never','N/A','invalid','Not recorded']) assert.equal(formatLastLogin(value,now),'Not recorded');
});
test('Legacy dates remain readable and modest clock skew shows Just now',()=>{
  assert.equal(+lastLoginDate('31-Dec-2026'),+new Date(2026,11,31));
  assert.equal(formatLastLogin(new Date(now+30000).toISOString(),now),'Just now');
});
