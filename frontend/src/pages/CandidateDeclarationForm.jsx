import React, { useState } from "react";
import { db } from "../firebase";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { useAuth } from "../context/AuthContext";
import toast from "react-hot-toast";
import axios from 'axios';

const CandidateDeclarationForm = () => {
    const { user } = useAuth();

    const [step, setStep] = useState(1);

    const[form, setForm] = useState({
        personal: {},
        address: {},
        education: [{}],
        employment: [{}],
        references: [{}],
        other: {},
        declaration: {
            agreed: false,
            signature: "",
        },
    });

    const handleChange = (section, field, value) => {
        setForm(prev => ({
            ...prev,
            [section]: {
                ...prev[section],
                [field]: value,
            },
        }));
    };

    const addEducation = () => {
        setForm(prev => ({
            ...prev,
            education: [...prev.education, {}]
        }));
    };

    const updateEducation = (index, field, value) => {
        const list = [...form.education];
        list[index][field] = value
        setForm(prev => ({
            ...prev,
            education: list
        }));
    };


    const addEmployment = () => {
        setForm(prev => ({
            ...prev,
            employment: [...prev.employment, {}]
        }));
    };

    const updateEmployment = (index, field, value) => {
        const list = [...form.employment];
        list[index][field] = value;

        setForm(prev => ({
            ...prev,
            employment: list
        }));
    };

    const addReference = () => {
        setForm(prev => ({
            ...prev,
            references: [...prev.references, {}]
        }));
    };

    const updateReference = (index, field, value) => {
        const list = [...form.references];
        list[index][field] = value;
        setForm(prev => ({
            ...prev,
            references: list
        }));
    };


    const handleSubmit = async () => {
        if(!form.declaration.agreed){
            return toast.error("You must accept declaration");
        }

        try {
            await addDoc(collection(db, "serviceRequests"), {
                userId: user.uid,
                userEmail: user.email,
                userName: user.displayName || "",
                serviceKey: "consent",
                consentData: {
                    fullName: form.personal?.fullName || "",
                    companyName: form.companyName,
                    agreed: form.declaratipn?.agreed || false,
                },

                status: "pending",
                remarks: "",
                reviewedBy: "",
                reviewedAt: null,
                submittedAt: serverTimestamp(),
            });

            toast.success("Form submitted successfully");
            setStep(1);
        } catch (err){
            console.error(err);
            toast.error("Submission failed");
        }
    };

    return(
        <div className="p-6 text-white">
            <h1 className="text-2xl mb-4">Candidate Declaration form</h1>

            {/* STEP RENDER */}
            {step === 1 && (
                <div>
                    <h2>Personal Details</h2>
                    <input placeholder="Full Name" onChange={(e) => handleChange("personal", "fullName", e.target.value)}/>
                    <input placeholder="Father Name" onChange={(e) => handleChange("personal", "fatherName", e.target.value)}/>
                    <input type= "date" onChange={(e) => handleChange("personal", "dob", e.target.value)}/>
                    <input placeholder="Phone" onChange={(e) => handleChange("personal", "phone", e.target.value)}/>
                </div>   
            )}

            {step === 2 && (
                <div>
                    <h2>Address</h2>
                    <input placeholder="Street" onChange={(e) => handleChange("address", "street", e.target.value)}/>
                    <input placeholder="City" onChange={(e) => handleChange("address", "city", e.target.value)}/>
                    <input placeholder="State" onChange={(e) => handleChange("address", "state", e.target.value)}/>
                </div>                    
            )}

            {step === 3 && (
                <div>
                    <h2>Education</h2>
                    {form.education.map((edu, idx) =>(
                        <div key= {idx}>
                            <input placeholder="Course" onChange={(e) => updateEducation(idx, "course", e.target.value)}/>
                            <input placeholder="University" onChange={(e) => updateEducation(idx, "university", e.target.value)}/>
                        </div>
                    ))}    
                    <button onClick={addEducation}> + Add Education</button>
                </div>    
            )}

            {step === 4 && (
                <div>
                    <h2>Employement</h2>
                    {form.employment.map((emp, idx) => (
                        <div key= {idx}>
                            <input placeholder="Company Name" onChange={(e) => updateEmployment(idx, "company", e.target.value)}/>
                            <input placeholder="Designation" onChange={(e) => updateEmployment(idx, "designation", e.target.value)}/>
                        </div>
                    ))}
                    <button onClick={addEmployment}>+ Add Employment</button>
                </div>
            )}

            {step === 5 && (
                <div>
                    <h2>References</h2>
                    {form.references.map((ref, idx) =>(
                        <div key={idx}>
                            <input placeholder="Name" onChange={(e) => updateReference(idx, "name", e.target.value)}/>
                            <input placeholder="Email" onChange={(e) => updateReference(idx, "email", e.target.value)}/>
                        </div>      
                    ))}
                    <button onClick={addReference}>+ Add Reference</button>
                </div>
            )}

            {step === 6 && (
                <div>
                    <h2>Other Details</h2>
                    <label>Criminal Case:
                        <select onChange={(e) => handleChange("other","criminal", e.target.value)}>
                            <option>No</option>
                            <option>Yes</option>
                        </select>
                    </label>
                </div>    
            )}

            {step === 7 && (
                <div>
                    <h2>Declaration</h2>
                    <textarea placeholder="Type your full name as signature" onChange={(e) => handleChange("declaration", "signature", e.target.value)}/>
                    <label>
                        <input type="checkbox" onChange={(e) => handleChange("declaration", "agreed", e.target.checked)}/>
                        I agree to all terms
                    </label>    
                </div>
            )}


            {/* NAVIGATION */}
            <div className="mt-4 space-x-2">
                {step > 1 && (
                    <button onClick={() => setStep(step -1)}>Back</button>
                )}

                {step < 7 && (
                    <button onClick={() => setStep(step+1)}>Next</button>
                )}

                {step === 7 && (
                    <button onClick= {handleSubmit}>Submit</button>
                )}
            </div>
        </div>
    );
};

export default CandidateDeclarationForm;