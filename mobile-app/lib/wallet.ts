import { transact } from '@solana-mobile/mobile-wallet-adapter-protocol';
import { Buffer } from 'buffer';
import bs58 from 'bs58';
import { api } from './api';
export async function signReport(hash:string){
 return transact(async wallet=>{
  const auth=await wallet.authorize({chain:'solana:devnet',identity:{name:'GeckoLens',uri:process.env.EXPO_PUBLIC_APP_URL||'https://example.com'}});
  const account=auth.accounts[0];if(!account)throw Error('No authorized account');
  const message=Uint8Array.from(Buffer.from('GeckoLens report SHA-256: '+hash,'utf8'));
  const signed=await wallet.signMessages({addresses:[account.address],payloads:[message]});
  if(!signed[0])throw Error('Wallet did not return a signed message');
  const payload=Buffer.from(signed[0]).toString('base64');
  const checked=await api<{valid:boolean}>('/v1/signature/verify',{hash,publicKey:account.address,signed:payload});
  if(!checked.valid)throw Error('Wallet signature did not verify against this report.');
  return {address:bs58.encode(Buffer.from(account.address,'base64')),publicKey:account.address,signed:payload,message:Buffer.from(message).toString('base64'),verified:true};
 });
}
