import http from "k6/http";
import {check,sleep} from "k6";
import { getToken } from "./getOauthToken.js";
import {createPL} from "./createPL.js";

const config = JSON.parse(open('./config.json'));

export const options = {


};

export function getResource(resourceType, resource_id, project_id){

    resourceType = "PhysicalLocation";
    project_id = "19632633902";
    resource_id = createPL(project_id);
    

    let token = getToken();

    console.log("TOKEN is: ", token)

    let payload = {
        headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
        },
    };

    let res = http.get(`${config.BASE_URL}/ime/rest/globalsearch/v2/search/detail/${resourceType}?query=id==${resource_id}&perspective=PLAN&project_id=${project_id}`, payload);
    
    if (res.status !== 200 )
        throw new Error(`Get Resource failed with status: ${res.status}`)

    return res;
}