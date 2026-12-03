# MedAssist – Patient Medication Information System

## Student

- Name: Rahaf Abu Khalaf
- ID: 1230809

## Project Description

MedAssist is a web application that I developed for the Web Services course.

The main idea of my project is to help doctors find medication information in one place and compare it with a patient's medical history, allergies, and current medications.

I created 15 fictional patient records and used four external REST API endpoints to retrieve real medication information.

## APIs Used

1. **RxNorm API:** Searches for medications by name and returns the RxCUI.
2. **DailyMed API:** Uses the RxCUI to find drug products and their SET IDs.
3. **openFDA Drug Label API:** Uses the SET ID to retrieve warnings, interactions, and other drug information.
4. **openFDA NDC API:** Uses the product NDC, when available, to retrieve active ingredients and strength.

## API Composition

In my project, the output of one API is used as the input of the next API.

Drug Name → RxCUI → SET ID → NDC → Drug Information

After collecting the drug information, the system compares it with the patient's records to display possible warnings.

## Main Features

- Select a patient and view their medical history.
- Search for medications.
- Select and filter drug products.
- Display medication information and warnings.
- Check for possible allergies and drug interactions.
- Check for duplicate medications.
- Display the status of each API request.
- Handle API errors.

## Technologies Used

- Python
- FastAPI
- Requests
- HTML
- CSS
- JavaScript
- JSON
- Postman

## How to Run the Project

1. Open the project folder in the terminal.

2. Install the required libraries:

   `pip install -r requirements.txt`

3. Open the backend folder:

   `cd backend`

4. Run the server:

   `uvicorn main:app --reload`

5. Open the following URL in your browser:

   http://127.0.0.1:8000

## Testing

I tested all four external API endpoints using Postman.

I also tested five different cases in my application:

- Medication allergy.
- Drug interaction.
- Medical condition conflict.
- Duplicate active ingredient.
- Invalid drug name.

All five planned functional test cases passed.

## Limitations

The patient records are fictional and were created for this project. Some APIs may return incomplete information, and the system only retrieves the first page of DailyMed results.

The system uses simple rules to display possible warnings. It does not perform a complete medical safety assessment.

This project is designed for educational purposes and should not be used to make real medical decisions.

## References

- [RxNorm API](https://lhncbc.nlm.nih.gov/RxNav/APIs/)
- [DailyMed API](https://dailymed.nlm.nih.gov/dailymed/webservices-help/)
- [openFDA Drug Label API](https://open.fda.gov/apis/drug/label/)
- [openFDA NDC API](https://open.fda.gov/apis/drug/ndc/)
- [FastAPI Documentation](https://fastapi.tiangolo.com/)
