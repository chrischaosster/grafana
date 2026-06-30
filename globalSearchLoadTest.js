import http from "k6/http";
import {check,sleep, fail} from "k6";
import { getToken } from "./getOauthToken.js";

// ✅ HTML reporter (inline import)
import { htmlReport } from "https://raw.githubusercontent.com/benc-uk/k6-reporter/main/dist/bundle.js";

// ✅ Optional: better console summary
import { textSummary } from "https://jslib.k6.io/k6-summary/0.0.1/index.js";


const config = JSON.parse(open('./config.json'));

export const options = {
    scenarios: {
        smoke: {
            exec: "getResource",
            executor: "constant-vus",
            vus: 1,
            duration: "10s",
        },
        stress: {
            exec: "getResource",
            executor: "ramping-vus",
            stages: [
                {duration: '5s', target: 3},
                {duration: '10s', target: 3},
                {duration: '5s', target: 0},
            ],
            startTime: "20s",
        },
    },
    
    thresholds: {
        'http_req_duration{group:oauth}': ["p(95)<500"],
        'http_req_duration{group:refresh_token}': ["p(95)<500"],  // 95% of requests < 500ms
        'http_req_duration{group:create_project}': ["p(95)<500"],
        'http_req_duration{group:get_tasks}': ["p(95)<500"],
        'http_req_duration{group:assign_task}': ["p(95)<500"],
        'http_req_duration{group:create_physical_location}': ["p(95)<500"],
        'http_req_duration{group:get_physical_location}': ["p(95)<500"],
        'http_req_duration{group:cancel_project}': ["p(95)<500"],
    },
};

const TOKEN_SAFETY_WINDOW = 30; // seconds

function login() {

  const res = http.post(config.tokenUrl, {
    grant_type: 'client_credentials',
    client_id: config.client_id,
    client_secret: config.client_secret,
    headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
    },},{ tags: { group: 'oauth' },});

  return {
    accessToken: res.json('access_token'),
    refreshToken: res.json('refresh_token'),
    expiresAt: Date.now() + res.json('expires_in') * 1000,
  };
}

function refresh(refreshToken) {
  const res = http.post(config.tokenUrl, {
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
    client_id: config.client_id,
    client_secret: config.client_secret,
    headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
    },
  },{tags: { group: 'refresh_token' },}
   
);

  return {
    accessToken: res.json('access_token'),
    refreshToken: res.json('refresh_token') || refreshToken,
    expiresAt: Date.now() + res.json('expires_in') * 1000,
  };
}

let tokenState;

export function createProject(){

    if (!tokenState) { tokenState = login(); }
  
    if (Date.now() > tokenState.expiresAt-TOKEN_SAFETY_WINDOW*1000)
        {tokenState=refresh(tokenState.refreshToken);}

    const date = new Date()

    let future_date = new Date(date.setDate(date.getDate() + 14))

    // format YYYY-MM-DD
    const process_end_date = future_date.toISOString().split('T')[0];

    let name = "bc" + (Math.floor(Math.random() * 1000)).toString();

    console.log("process_end_date: ",process_end_date)
    console.log("name: ",name)

    let payload = {
        "initialParameters": {
            "FINISHED_DUE_DATE": `${process_end_date}`
        },
        "name": `${name}`,
        "processDefinitionKey": "dcp",
    };

    let res = http.post(`${config.BASE_URL}/ime/rest/inventory-processes/external/v2/process-instances?perspective=LIVE`, 
        JSON.stringify(payload),{
         headers: {
            'Authorization': `Bearer ${tokenState.accessToken}`,
            'Content-Type': 'application/json',
        },
        tags: { group: 'create_project' }}
    );

    if (res.status === 400)
        console.log("RESPONSE BODY IS: ", res.body)
    
    if (res.status !== 200 && res.status !== 201)
        throw new Error(`Create Project failed with status: ${res.status}`)

    const jsonBody = res.json();
    const project_id = jsonBody.id;
    const user_id = jsonBody.createdBy;
    const project_resource_id = jsonBody.processVariables.PROJECT_ID;

    console.log("User ID: ", user_id)

    if (!tokenState) { tokenState = login(); }
  
    if (Date.now() > tokenState.expiresAt-TOKEN_SAFETY_WINDOW*1000)
        {tokenState=refresh(tokenState.refreshToken);}

    let payloadTasks = {
        headers: {
            'Authorization': `Bearer ${tokenState.accessToken}`,
            'Content-Type': 'application/json',
        },
        tags: { group: 'get_tasks' }
    };

    let responseGetTasks = http.get(`${config.BASE_URL}/ime/rest/inventory-processes/external/v2/process-instances/${project_id}/tasks?perspective=LIVE`, payloadTasks);

    if (responseGetTasks.status !== 200)
        throw new Error(`Get Tasks failed with status: ${responseGetTasks.status}`)

    const jsonBodyTasks = responseGetTasks.json();
    const task_id = jsonBodyTasks.tasks[0].id;

    console.log("TASK ID is: ", task_id)

    if (!tokenState) { tokenState = login(); }
  
    if (Date.now() > tokenState.expiresAt-TOKEN_SAFETY_WINDOW*1000)
        {tokenState=refresh(tokenState.refreshToken);}

    let payloadAssignTasks = {
        "assignee": `${user_id}`,
    };

    let params = {
            headers: {
            'Authorization': `Bearer ${tokenState.accessToken}`,
            'Content-Type': 'application/json',
        },
        tags: { group: 'assign_task' }
    };

    let responseAssignTask = http.put(`${config.BASE_URL}/ime/rest/inventory-processes/external/v3/tasks/${task_id}/assignee?perspective=LIVE`, JSON.stringify(payloadAssignTasks), params
);

    if (responseAssignTask.status !== 204)
        throw new Error(`Assign Tasks failed with status: ${responseAssignTask.status}`)

    return {'project_id': project_resource_id,
            'proccess_id': project_id};
}

export function createPL(){

    let object = createProject();

    let project_id = object['project_id'];
    let proccess_id = object['proccess_id'];

    let resource_name = "bc" + Math.floor(Math.random() * 1000).toString();

    console.log("RESOURCE NAME IS: ", resource_name);

    if (!tokenState) { tokenState = login(); }
  
    if (Date.now() > tokenState.expiresAt-TOKEN_SAFETY_WINDOW*1000)
        {tokenState=refresh(tokenState.refreshToken);}

    let payload = {
        "id": null,
        "type": "FAC",
        "name": resource_name,
        "description": "Fibre active cabinet bc589",
        "coordinateX": 51.899286,
        "coordinateY": -1.175122,
        "longitude": 51.899286,
        "latitude": -1.175122,
        "remarks": "Additional information",
        "masterAddress": {
            "type": "Address",
            "id": 61302917
        },
        "masterModel": null,
        "location": null,
        "parentLocation": null,
        "masterCityArea": {
            "type": "City",
            "id": 648698
        },
        "additionalAttributes": [
                {
                    "name": "gisid",
                    "value": resource_name
                },
                {
                    "name": "uprn",
                    "value": null
                },
                {
                    "name": "ModelName",
                    "value": "FN Active Cab"
                },
                {
                    "name": "cfh_comment",
                    "value": null
                },
                {
                    "name": "date_installed",
                    "value": null
                },
                {
                    "name": "FlexibilityPointRule",
                    "value": null
                },
                {
                    "name": "Manufacturer",
                    "value": "Unknown"
                },
                {
                    "name": "FundingProgramme",
                    "value": null
                },
                {
                    "name": "construction_status",
                    "value": "In Service"
                },
                {
                    "name": "cfh_location_descr",
                    "value": null
                },
                {
                    "name": "cfh_type",
                    "value": "Cabinet"
                },
                {
                    "name": "cfh_owner",
                    "value": "CityFibre Holdings Ltd"
                }
            ],
        };

    let res = http.post(`${config.BASE_URL}/ime/rest/location-inventory/physicallocations?perspective=PLAN&project_id=${project_id}`, 
        JSON.stringify(payload),{
         headers: {
            'Authorization': `Bearer ${tokenState.accessToken}`,
            'Content-Type': 'application/json',
        },
        tags: { group: 'create_physical_location' },}
    );

    if (res.status === 400 || res.status === 422)
        console.log("RESPONSE BODY IS: ", res.body)
    
    if (res.status !== 200 )
        throw new Error(`Create Resource failed with status: ${res.status}`)

    const jsonBody = res.json();
    const uri = jsonBody.uri;

    // Extract digits between 'physicallocations/' and the '?' character
    const match = uri.match(/physicallocations\/(\d+)\?/);

    if (match) {
        const locationId = match[1];
        console.log(locationId); 

        let object = {
            "locationId": locationId, 
            "projectId": project_id,
            "proccessId": proccess_id,
        }

        return object;
    }
    else 
        throw new Error("No Location id identified!!!")
}

export function getResource(){

    if (!tokenState) { tokenState = login(); }
    
    if (Date.now() > tokenState.expiresAt-TOKEN_SAFETY_WINDOW*1000)
        {tokenState=refresh(tokenState.refreshToken);}

    let resourceType = "PhysicalLocation";
    let object = createPL();

    let resource_id = object["locationId"];
    let project_id = object["projectId"];
    let proccess_id = object["proccessId"];

    console.log("LocationId: ", resource_id);
    console.log("ProjectId: ", project_id);

    let payload = {
        headers: {
            'Authorization': `Bearer ${tokenState.accessToken}`,
            'Content-Type': 'application/json',
        },
        tags: { group: 'get_physical_location' }
    };

    let res = http.get(`${config.BASE_URL}/ime/rest/globalsearch/v2/search/detail/${resourceType}?query=id==${resource_id}&perspective=PLAN&project_id=${project_id}`, payload);
    
    if (res.status !== 200 )
        throw new Error(`Get Resource failed with status: ${res.status}`)

    console.log("RESPONSE IS: ", res);

    if (!tokenState) { tokenState = login(); }
    
    if (Date.now() > tokenState.expiresAt-TOKEN_SAFETY_WINDOW*1000)
        {tokenState=refresh(tokenState.refreshToken);}

    let payloadCancelProject = {
        'transitionName':'Cancel',
    };

    let responseCancelProject = http.post(`${config.BASE_URL}/ime/rest/inventory-processes/api/process/${proccess_id}/transitions?perspective=LIVE`, JSON.stringify(payloadCancelProject),
        {headers: {
            'Authorization': `Bearer ${tokenState.accessToken}`,
            'Content-Type': 'application/json',
        },
        tags: { group: 'cancel_project' }});
    
    if (responseCancelProject.status !== 204 )
        throw new Error(`Cancel Project failed with status: ${responseCancelProject.status}`)

    sleep(1);

    return res;
};


// ✅ Custom summary output (HTML + console)
export function handleSummary(data) {
  return {
    // ✅ HTML report file
    "summary.html": htmlReport(data),

    // ✅ Optional JSON (useful for automation / Excel conversion)
    "summary.json": JSON.stringify(data, null, 2),

    // ✅ Console output (clean)
    stdout: textSummary(data, { indent: " ", enableColors: true }),
  };
};