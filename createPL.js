import http from "k6/http";
import {check,sleep} from "k6";
import { getToken } from "./getOauthToken.js";

const config = JSON.parse(open('./config.json'));

export const options = {


};

export function createPL(project_id){

    project_id = "19632633902";
    let resource_name = "bc" + Math.floor(Math.random() * 1000).toString();

    console.log("RESOURCE NAME IS: ", resource_name);

    let token = getToken();

    let payload = {
        "id": null,
        "type": "FAC",
        "name": `${resource_name}`,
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
                    "value": `${resource_name}`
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
            ]
        };

    let res = http.post(`${config.BASE_URL}/ime/rest/location-inventory/physicallocations?perspective=PLAN&project_id=${project_id}`, 
        JSON.stringify(payload),{
         headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
        },}
    );

    if (res.status === 400)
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
        return locationId;
    }
    else 
        throw new Error("No Location id identified!!!")
}