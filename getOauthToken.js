import http from "k6/http";
import {check,sleep} from "k6";

export const options = {
  insecureSkipTLSVerify: true, // Tells k6 to allow self-signed/invalid HTTPS certificates
};

const config = JSON.parse(open('./config.json'));

export function getToken(){

    let payload = {
        "client_id":config.client_id,
        "grant_type":config.grant_type,
        "client_secret":config.client_secret,
    };
    
    let res = http.post(`${config.BASE_URL}/ime/auth/realms/OSS/protocol/openid-connect/token`,payload, {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    });

    if (res.status == 400)
        console.log("RESPONSE IS: ", res.body)

    if (res.status !== 200 )
        throw new Error(`Get Token failed with status: ${res.status}`)

    const jsonBody = res.json();
  
    // Grab the property (usually called 'access_token' or 'token')
    const token = jsonBody.access_token; 

    return token;
};