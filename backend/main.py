
from fastapi import FastAPI, HTTPException
import requests
from fastapi.staticfiles import StaticFiles
from pathlib import Path
import json
app = FastAPI()

def fetch_api(url, params):

    try:
        r = requests.get(
            url,
            params=params,
            timeout=15
        )

        r.raise_for_status()

        return r.json()

    except requests.exceptions.Timeout:

        raise HTTPException(
            status_code=504,
            detail="External API request timed out"
        )

    except requests.exceptions.HTTPError as e:

        if e.response.status_code == 404:
            raise HTTPException(
                status_code=404,
                detail="Drug information not found"
            )

        raise HTTPException(
            status_code=502,
            detail="External API returned an error"
        )

    except requests.exceptions.RequestException:

        raise HTTPException(
            status_code=502,
            detail="Unable to retrieve external API data"
        )


PATIENTS_FILE = Path(__file__).resolve().parent / "patients.json"

with open(PATIENTS_FILE, "r") as file:
    patients = json.load(file)

@app.get("/patients")
def get_patients():

    entries = []

    for patient in patients:

        resource = {
            "resourceType": "Patient",
            "id": patient["id"],
            "name": [
                {
                    "given": [patient["name"].split()[0]],
                    "family": patient["name"].split()[-1]
                }
            ],
            "gender": patient["gender"],
            "birthDate": patient["birthDate"]
        }

        entries.append({"resource": resource})

    return {
        "resourceType": "Bundle",
        "type": "searchset",
        "total": len(entries),
        "entry": entries
    }

@app.get("/medications/{patient_id}")
def get_medications(patient_id: str):

    entries = []

    for patient in patients:

        if patient["id"] == patient_id:

            for medication in patient["medications"]:

                resource = {
                    "resourceType": "MedicationRequest",
                    "medicationCodeableConcept": {
                        "text": medication
                    }
                }

                entries.append({"resource": resource})

    return {
        "resourceType": "Bundle",
        "total": len(entries),
        "entry": entries
    }


@app.get("/products/{rxcui}")
def get_products(rxcui: str):

    url = "https://dailymed.nlm.nih.gov/dailymed/services/v2/spls.json"

    params = {"rxcui": rxcui}

    return fetch_api(url, params)


@app.get("/labels/{setid}")
def get_label(setid: str):

    url = "https://api.fda.gov/drug/label.json"

    params = {"search": f'set_id:"{setid}"'}

    return fetch_api(url, params)



@app.get("/ndc/{product_ndc}")
def get_ndc(product_ndc: str):

    url = "https://api.fda.gov/drug/ndc.json"

    params = {"search": f'product_ndc:"{product_ndc}"'}

    return fetch_api(url, params)



frontend = Path(__file__).resolve().parent.parent / "frontend"




@app.get("/allergies/{patient_id}")
def get_allergies(patient_id: str):

    entries = []

    for patient in patients:

        if patient["id"] == patient_id:

            for allergy in patient["allergies"]:

                resource = {
                    "resourceType": "AllergyIntolerance",
                    "code": {
                        "text": allergy
                    }
                }

                entries.append({"resource": resource})

    return {
        "resourceType": "Bundle",
        "total": len(entries),
        "entry": entries
    }

@app.get("/conditions/{patient_id}")
def get_conditions(patient_id: str):

    entries = []

    for patient in patients:

        if patient["id"] == patient_id:

            for condition in patient["conditions"]:

                resource = {
                    "resourceType": "Condition",
                    "code": {
                        "text": condition
                    }
                }

                entries.append({"resource": resource})

    return {
        "resourceType": "Bundle",
        "total": len(entries),
        "entry": entries
    }


@app.get("/safety/{patient_id}/{setid}")
def check_safety(patient_id: str, setid: str):

    if not any(p["id"] == patient_id for p in patients):
        raise HTTPException(
            status_code=404,
            detail="Patient not found"
        )

    allergy_data = get_allergies(patient_id)
    condition_data = get_conditions(patient_id)
    medication_data = get_medications(patient_id)
    label_data = get_label(setid)

    allergies = []
    conditions = []
    medications = []
    alerts = []

    # Extract allergies
    for item in allergy_data.get("entry", []):

        name = item["resource"].get("code", {}).get("text")

        if name and name not in allergies:
            allergies.append(name)

    # Extract medical conditions
    for item in condition_data.get("entry", []):

        name = item["resource"].get("code", {}).get("text")

        if name and name not in conditions:
            conditions.append(name)

    # Extract recorded medications
    for item in medication_data.get("entry", []):

        name = item["resource"].get(
            "medicationCodeableConcept", {}
        ).get("text")

        if name and name not in medications:
            medications.append(name)

    # Extract drug information
    if not label_data.get("results"):
        raise HTTPException(
            status_code=404,
            detail="Drug label not found"
        )

    label = label_data["results"][0]

    openfda = label.get("openfda", {})

    # Collect drug identification information
    drug_text = " ".join(
        label.get("active_ingredient", []) +
        openfda.get("generic_name", []) +
        openfda.get("brand_name", []) +
        openfda.get("substance_name", []) +
        label.get("description", [])
    ).lower()

    ingredients = " ".join(
        label.get("active_ingredient", []) +
        label.get("inactive_ingredient", []) +
        openfda.get("substance_name", []) +
        openfda.get("generic_name", [])
    ).lower()

    # Collect warning information
    warnings = " ".join(
        label.get("warnings", []) +
        label.get("warnings_and_cautions", []) +
        label.get("drug_interactions", []) +
        label.get("contraindications", []) +
        label.get("boxed_warning", [])
    ).lower()

    # General allergy screening
    for allergy in allergies:

        if allergy.lower() in ingredients:

            alerts.append({
                "type": "Potential Allergy Match",
                "message": "Ingredient match: " + allergy
            })

    # Penicillin allergy screening
    for allergy in allergies:

        if "penicillin" in allergy.lower():

            if "amoxicillin" in drug_text:

                alerts.append({
                    "type": "Potential Allergy Conflict",
                    "message": "Amoxicillin belongs to the "
                               "penicillin family. "
                               "Clinical verification required."
                })

    # Condition screening
      # Condition screening
    for condition in conditions:

        if condition.lower() in warnings:

            alerts.append({
                "type": "Condition Reference",
                "message": "Condition mentioned in label: "
                           + condition
            })

    # Ibuprofen and stomach ulcer screening
    for condition in conditions:

        if "ulcer" in condition.lower():

            if "ibuprofen" in drug_text:

                alerts.append({
                    "type": "Potential Condition Conflict",
                    "message": "Ibuprofen may increase the risk "
                               "of gastrointestinal bleeding "
                               "in patients with a history of ulcers."
                })

    # Example drug interaction screening
    for medication in medications:

        if ("warfarin" in medication.lower()
                and "warfarin" in warnings):

            alerts.append({
                "type": "Potential Drug Interaction",
                "message": "Warfarin warning found in drug label."
            })

   
    # Dynamic duplicate ingredient screening
    ingredient_names = (
        openfda.get("substance_name", []) +
        openfda.get("generic_name", [])
    )

    for medication in medications:

        for ingredient in ingredient_names:

            if medication.lower() in ingredient.lower():

                alerts.append({
                    "type": "Potential Duplicate Ingredient",
                    "message": medication +
                               " is already recorded. "
                               "Check for duplication if "
                               "adding this drug."
                })

                break

    # Report missing identification information
    if not drug_text.strip():

        alerts.append({
            "type": "Incomplete Drug Information",
            "message": "Drug identity could not be checked "
                       "using available label fields."
        })

    return {
        "patient_id": patient_id,
        "allergies": allergies,
        "conditions": conditions,
        "medications": medications,
        "alerts": alerts,
        "disclaimer": "Limited educational screening. "
                      "Clinical verification required."
    }

@app.get("/search-drug/{name}")
def search_drug(name: str):

    url = "https://rxnav.nlm.nih.gov/REST/drugs.json"

    params = {"name": name}

    return fetch_api(url, params)
    
app.mount("/", StaticFiles(directory=frontend, html=True), name="frontend")