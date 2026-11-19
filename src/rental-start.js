import {validDate,taipeiDate} from './domain.js';
import {parseLease} from './lease.js';
export function validateEventTiming(type,date,leasePeriod,today=taipeiDate()){
 if(!['new','renew','exit'].includes(type)||!validDate(date)||(type!=='new'&&date>today))throw Error('異動日期或類型不合法');
 if(type==='new'){
  if(date<'2000-01-01'||date>'2099-12-31')throw Error('承租起始日不合法');
  const lease=parseLease(leasePeriod);
  if(!lease.leasePeriod)throw Error('請填寫承租租期');
  if(lease.leaseStart!==date)throw Error('承租起始日須與下方租期開始日相同，請重新確定套用或修正手動租期');
 }
}
