
async function getApiError(response) {

    const data = await response.json().catch(() => ({}));

    return data.detail || "Unable to retrieve information";
}



// Display API execution status
function showStatus(api, status) {

    const statusBox = document.getElementById("apiStatus");

    let p = Array.from(statusBox.children).find(
        item => item.dataset.api === api
    );

    if (!p) {
        p = document.createElement("p");
        p.dataset.api = api;
        statusBox.appendChild(p);
    }

    p.textContent = api + ": " + status;
    p.className = "";

    if (status === "Success") {

        p.classList.add("success");

    } else if (status.startsWith("Skipped")) {

        p.classList.add("skipped");

    } else {

        p.classList.add("failed");
    }
}


// API 1: Load patients
async function loadPatients() {

    try {

        const response = await fetch("/patients");

        if (!response.ok) {
            throw new Error("Unable to load patients");
        }

        const data = await response.json();

        showStatus("Local Patient API", "Success");

        const patients = document.getElementById("patients");

        (data.entry || []).forEach(item => {

            const patient = item.resource;
            const option = document.createElement("option");

            const name = patient.name?.[0];

            const fullName = name
                ? [...(name.given || []), name.family || ""]
                    .join(" ").trim()
                : "";

            option.value = patient.id;
            option.textContent = fullName || patient.id;

            option.dataset.gender =
                patient.gender || "Not available";

            option.dataset.birthDate =
                patient.birthDate || "Not available";

            patients.appendChild(option);
        });

    } catch (error) {

        showStatus("Local Patient API", "Failed");
    }
}


// Display patient information

async function showPatientInfo() {

    const patients = document.getElementById("patients");
    const patientInfo = document.getElementById("patientInfo");

    patientInfo.textContent = "";
    document.getElementById("drugInfo").textContent = "";

    const patientId = patients.value;

    if (!patientId) return;

    const selected = patients.options[patients.selectedIndex];

    const information = [
        ["Name", selected.textContent],
        ["Gender", selected.dataset.gender],
        ["Birth Date", selected.dataset.birthDate],
        ["Patient ID", patientId]
    ];

    information.forEach(item => {

        const p = document.createElement("p");

        p.textContent = item[0] + ": " + item[1];

        patientInfo.appendChild(p);
    });

    const endpoints = [
        {
            url: "/medications/" + patientId,
            title: "Current Medications",
            api: "Local Medication API"
        },
        {
            url: "/conditions/" + patientId,
            title: "Medical Conditions",
            api: "Local Condition API"
        },
        {
            url: "/allergies/" + patientId,
            title: "Known Allergies",
            api: "Local Allergy API"
        }
    ];

    for (const endpoint of endpoints) {

        try {

            const response = await fetch(endpoint.url);

            if (!response.ok) {
                throw new Error("Unable to load records");
            }

            const data = await response.json();

            if (patients.value !== patientId) return;

            showStatus(endpoint.api, "Success");

            const heading = document.createElement("h3");

            heading.textContent =
                endpoint.title + " (" + data.total + ")";

            patientInfo.appendChild(heading);

            const list = document.createElement("ul");

            (data.entry || []).forEach(item => {

                const resource = item.resource;

                const name =
                    resource.medicationCodeableConcept?.text ||
                    resource.code?.text;

                if (name) {

                    const li = document.createElement("li");

                    li.textContent = name;

                    if (endpoint.title === "Known Allergies") {
                        li.classList.add("allergy-item");
                    }

                    list.appendChild(li);
                }
            });

            if (list.children.length === 0) {

                const li = document.createElement("li");

                li.textContent = "No records found";

                list.appendChild(li);
            }

            patientInfo.appendChild(list);

        } catch (error) {

            if (patients.value !== patientId) return;

            showStatus(endpoint.api, "Failed");

            const p = document.createElement("p");

            p.textContent = endpoint.title + ": Unavailable";

            patientInfo.appendChild(p);
        }
    }
}


// API 2: Search drugs using RxNorm
async function searchDrug() {

    const name = document.getElementById("drugSearch")
        .value.trim();

    const medications = document.getElementById("medications");

    if (!name) {

        alert("Please enter a drug name");
        return;
    }

    medications.innerHTML =
        '<option value="">Select a medication</option>';

    document.getElementById("products").innerHTML =
        '<option value="">Select a product</option>';

    document.getElementById("drugInfo").textContent = "";

    try {

        const response = await fetch(
            "/search-drug/" + encodeURIComponent(name)
        );
        if (!response.ok) throw new Error(await getApiError(response));

        const data = await response.json();

        showStatus("RxNorm API", "Success");

        const groups = data.drugGroup?.conceptGroup || [];

        groups.forEach(group => {

            // Generic clinical drugs only
            if (group.tty !== "SCD") {
                return;
            }

            (group.conceptProperties || []).forEach(drug => {

                const option = document.createElement("option");

                option.value = drug.rxcui;
                option.textContent = drug.name;

                medications.appendChild(option);
            });
        });

        if (medications.options.length === 1) {

            alert("No matching clinical drugs found");
        }

    } catch (error) {

        showStatus("RxNorm API", "Failed");

        alert(error.message);
    }
}


// API 3: Load DailyMed products
async function loadProducts() {
    document.getElementById("productFilter").value = "";
    const rxcui = document.getElementById("medications").value;
    const products = document.getElementById("products");

    products.innerHTML =
        '<option value="">Select a product</option>';

    document.getElementById("drugInfo").textContent = "";

    if (!rxcui) {
        return;
    }

    try {

        const response = await fetch("/products/" + rxcui);
        if (!response.ok) throw new Error(await getApiError(response));

        const data = await response.json();

        showStatus("DailyMed API", "Success");

        const seen = new Set();

        (data.data || []).forEach(item => {

            if (!item.setid || seen.has(item.setid)) {
                return;
            }

            seen.add(item.setid);

            const option = document.createElement("option");

            option.value = item.setid;

            option.textContent = item.title +
                " (" + item.setid.substring(0, 8) + ")";

            products.appendChild(option);
        });

        if (products.options.length === 1) {

            alert("No drug products found");
        }

    } catch (error) {

        showStatus("DailyMed API", "Failed");

        alert(error.message);
    }
}


// Display drug information
function showField(title, value) {

    const p = document.createElement("p");

    p.textContent = title + ": " +
        (value || "Not available");

    if (
        title.startsWith("Potential") ||
        title === "Warning" ||
        title === "Label mentions" ||
        title === "Incomplete Drug Information"
    ) {
        p.classList.add("warning");
    }

    document.getElementById("drugInfo").appendChild(p);
}


// Retrieve drug information
async function getDrugInformation() {

    const patientId = document.getElementById("patients").value;

    const setid = document.getElementById("products").value;

    const drugInfo = document.getElementById("drugInfo");

    if (!patientId) {

        alert("Please select a patient");
        return;
    }

    if (!setid) {

        alert("Please select a product");
        return;
    }

    drugInfo.textContent = "Loading...";

    try {

        // API 4: openFDA Drug Label
        const response = await fetch("/labels/" + setid);

        showStatus("openFDA Label API",
            response.ok ? "Success" : "Failed");

        if (!response.ok)
            throw new Error(await getApiError(response));
        const data = await response.json();

        const label = data.results?.[0];

        if (!label) {

            throw new Error("Drug label not found");
        }

        drugInfo.textContent = "";
        const medications = document.getElementById("medications");

        const selectedMedication =
            medications.options[medications.selectedIndex].text;

        showField("Selected Medication", selectedMedication);

        showField("RxNorm ID", medications.value);
        const products = document.getElementById("products");

        const selectedProduct =
            products.options[products.selectedIndex].text;

        showField("Brand",
            label.openfda?.brand_name?.[0] || selectedProduct);


        // Active ingredient
        const ingredientText =
            (label.active_ingredient || []).join(" ");

        let ingredient =
            label.openfda?.generic_name?.join(", ");

        if (!ingredient) {

            if (ingredientText.toLowerCase().includes("acetaminophen")) {

                ingredient = "Acetaminophen (label match)";

            } else {

                ingredient = "See label details";
            }
        }

        showField("Active Ingredient", ingredient);


        // API 5: openFDA NDC
        const ndc = label.openfda?.product_ndc?.[0];

        if (ndc) {

            try {

                const ndcResponse = await fetch("/ndc/" + ndc);

                showStatus("openFDA NDC API",
                    ndcResponse.ok ? "Success" : "Failed");

                if (ndcResponse.ok) {

                    const ndcData = await ndcResponse.json();

                    const product = ndcData.results?.[0];

                    const strengths = (
                        product?.active_ingredients || []
                    ).map(item =>
                        item.name + " " + item.strength
                    );

                    showField("Strength", strengths.join(", "));

                } else {

                    showField("Strength", "Not available");
                }

            } catch (error) {

                showStatus("openFDA NDC API", "Failed");

                showField("Strength", "Not available");
            }

        } else {

            showStatus("openFDA NDC API",
                "Skipped - No NDC available");

            showField("Strength", "See label details");
        }


        // Important warnings
        const warningText = [
            ...(label.warnings || []),
            ...(label.warnings_and_cautions || []),
            ...(label.contraindications || []),
            ...(label.boxed_warning || []),
            ...(label.drug_interactions || [])
        ].join(" ");

        const warnings = warningText.toLowerCase();

        const heading = document.createElement("h3");

        heading.textContent = "Important Warnings";

        drugInfo.appendChild(heading);

        const warningRules = [
            ["anaphylaxis", "Severe allergic reaction"],
            ["hypersensitivity", "Hypersensitivity reactions"],
            ["diarrhea", "Diarrhea"],
            ["stomach bleeding", "Stomach bleeding"],
            ["liver damage", "Liver damage"],
            ["warfarin", "Warfarin interaction warning"],
            ["other drugs containing acetaminophen",
                "Duplicate acetaminophen products"],
            ["lactic acidosis", "Lactic acidosis"],
            ["kidney", "Kidney-related information"]
        ];

        let warningFound = false;

        warningRules.forEach(rule => {

            if (warnings.includes(rule[0])) {

                showField("Label mentions", rule[1]);

                warningFound = true;
            }
        });

        if (!warningFound) {

            showField("Warnings",
                "Review label details for additional warnings");
        }


        // Expandable label details
        const details = document.createElement("details");

        const summary = document.createElement("summary");

        summary.textContent = "View label details";

        details.appendChild(summary);

        const p = document.createElement("p");

        p.textContent = ingredientText + "\n\n" +
            (warningText || "Warnings not available");

        details.appendChild(p);

        drugInfo.appendChild(details);


        // API 6: Patient Safety Review
        const safetyResponse = await fetch(
            "/safety/" + patientId + "/" + setid
        );

        showStatus("Patient Safety API",
            safetyResponse.ok ? "Success" : "Failed");

   if (!safetyResponse.ok) throw new Error(await getApiError(safetyResponse));

        const safety = await safetyResponse.json();

        const safetyHeading = document.createElement("h3");

        safetyHeading.textContent = "Patient Safety Review";

        drugInfo.appendChild(safetyHeading);

        showField("Allergies",
            safety.allergies.join(", ") || "No records found");

        showField("Conditions",
            safety.conditions.join(", ") || "No records found");

        showField("Recorded Medications",
            safety.medications.join(", ") || "No records found");

        if (safety.alerts.length === 0) {

            showField("Alerts",
                "No matches found in limited screening");

        } else {

            safety.alerts.forEach(alert => {

                showField(alert.type, alert.message);
            });
        }

        showField("Note", safety.disclaimer);

    } catch (error) {

        if (drugInfo.textContent === "Loading...") {

            drugInfo.textContent = "";
        }

        showField("Error", error.message);
    }
}


// Event listeners
document.getElementById("patients")
    .addEventListener("change", showPatientInfo);

document.getElementById("drugSearchBtn")
    .addEventListener("click", searchDrug);

document.getElementById("medications")
    .addEventListener("change", loadProducts);

document.getElementById("searchBtn")
    .addEventListener("click", getDrugInformation);


// Search when pressing Enter
document.getElementById("drugSearch")
    .addEventListener("keydown", function (event) {

        if (event.key === "Enter") {

            searchDrug();
        }
    });

function filterProducts() {

    const filter = document.getElementById("productFilter");
    const products = document.getElementById("products");

    if (!filter || !products) return;

    const search = filter.value.toLowerCase();

    Array.from(products.options).forEach(option => {

        if (!option.value) return;

        option.hidden = !option.textContent
            .toLowerCase().includes(search);
    });

    if (products.selectedOptions[0]?.hidden) {
        products.value = "";
        document.getElementById("drugInfo").textContent = "";
    }
}

document.getElementById("productFilter")
    ?.addEventListener("input", filterProducts);

// Load patients when opening the website
loadPatients();
