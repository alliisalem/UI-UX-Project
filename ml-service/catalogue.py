"""
Tudie – single source of truth for the symptom catalogue and the
supported prediction categories (SRS 2.5: "initial supported categories
must remain limited and explicitly documented").

train.py reads this file and generates:
  * frontend/js/models/catalogue.js   (used by the browser and the Express API)
  * frontend/js/models/demo-model.js  (exported Logistic Regression weights)
  * database/seed.sql              (Symptom + Model seed rows)
"""

# ---------------------------------------------------------------------------
# Complaint categories (the only four the prototype supports)
# ---------------------------------------------------------------------------
CATEGORIES = {
    "injury": {
        "label": "Muscle, joint or sports injury",
        "short": "Injury",
        "hint": "Sprains, strains, knocks and overuse pain",
    },
    "headache": {
        "label": "Headache",
        "short": "Headache",
        "hint": "Head pain, pressure or migraine-type symptoms",
    },
    "respiratory": {
        "label": "Cold, flu or allergy symptoms",
        "short": "Cold & flu",
        "hint": "Cough, sore throat, runny nose, fever",
    },
    "digestive": {
        "label": "Stomach or digestive problem",
        "short": "Stomach",
        "hint": "Nausea, cramps, heartburn, diarrhoea",
    },
}

# ---------------------------------------------------------------------------
# Symptom catalogue: code -> (display name, category, description)
# category "warning" = urgent warning signs (used by the safety layer only,
# never sent to the model).
# ---------------------------------------------------------------------------
SYMPTOMS = [
    # injury
    ("pain_on_movement", "Pain when moving", "injury", "Pain that increases when you move the affected area."),
    ("swelling", "Swelling", "injury", "Visible puffiness around the injured area."),
    ("bruising", "Bruising", "injury", "Blue, purple or dark discolouration of the skin."),
    ("heard_pop", "Heard or felt a pop", "injury", "A popping sound or sensation at the moment of injury."),
    ("joint_instability", "Joint feels unstable", "injury", "The joint feels loose or gives way."),
    ("muscle_tightness", "Muscle tightness or cramping", "injury", "A tight, knotted or cramping muscle."),
    ("tenderness_bone", "Tender directly over a bone", "injury", "Pressing on the bone itself is painful."),
    ("reduced_range", "Reduced range of movement", "injury", "You cannot move the area as far as usual."),
    ("difficulty_bearing_weight", "Hard to put weight on it or use it", "injury", "Difficulty standing on, gripping with or using the area."),
    ("stiffness", "Stiffness", "injury", "The area feels stiff, especially after rest."),
    ("gradual_onset_activity", "Pain built up over weeks of activity", "injury", "Pain that developed gradually with repeated activity."),
    ("mech_twist", "Twisted or rolled the joint", "injury", "The injury happened by twisting or rolling."),
    ("mech_impact", "Direct hit or fall onto it", "injury", "The injury happened from a blow or a fall."),
    ("mech_overstretch", "Over-stretched or over-used a muscle", "injury", "The injury happened while sprinting, lifting or stretching."),
    # headache
    ("throbbing_pain", "Throbbing or pulsing pain", "headache", "Pain that beats like a pulse."),
    ("band_pressure", "Tight band or pressure around the head", "headache", "A squeezing feeling around the forehead or head."),
    ("one_sided_pain", "Pain on one side of the head", "headache", "Pain mainly on the left or the right."),
    ("light_sensitivity", "Sensitivity to light or noise", "headache", "Light or sound makes the pain worse."),
    ("visual_aura", "Visual changes before the headache", "headache", "Zig-zag lines, flashes or blind spots before the pain."),
    ("facial_pressure", "Pressure around eyes, cheeks or forehead", "headache", "Fullness or pressure in the face."),
    ("neck_tension", "Neck or shoulder tension", "headache", "Tight neck or shoulder muscles."),
    ("worse_bending", "Worse when bending forward", "headache", "Pain increases when you lean forward."),
    ("worse_activity", "Worse with physical activity", "headache", "Routine activity like climbing stairs makes it worse."),
    # respiratory
    ("cough", "Cough", "respiratory", "A dry or chesty cough."),
    ("sore_throat", "Sore throat", "respiratory", "Pain or scratchiness in the throat."),
    ("runny_nose", "Runny nose", "respiratory", "Clear or coloured nasal discharge."),
    ("nasal_congestion", "Blocked or stuffy nose", "respiratory", "Difficulty breathing through the nose."),
    ("sneezing", "Sneezing", "respiratory", "Frequent sneezing."),
    ("fever", "Fever or feeling hot", "respiratory", "A raised temperature or feeling feverish."),
    ("body_aches", "Body aches", "respiratory", "Aching muscles all over."),
    ("fatigue", "Tiredness or exhaustion", "respiratory", "Feeling unusually tired or weak."),
    ("itchy_eyes", "Itchy or watery eyes", "respiratory", "Eyes that itch or water."),
    ("chills", "Chills or shivering", "respiratory", "Feeling cold and shivery."),
    ("sudden_onset", "Symptoms came on suddenly", "respiratory", "Went from well to unwell within hours."),
    ("trigger_exposure", "Worse around dust, pollen or pets", "respiratory", "Symptoms flare with specific exposures."),
    # digestive
    ("nausea", "Nausea", "digestive", "Feeling sick to your stomach."),
    ("vomiting", "Vomiting", "digestive", "Being sick."),
    ("diarrhoea", "Diarrhoea", "digestive", "Loose or watery stools."),
    ("abdominal_cramps", "Stomach cramps", "digestive", "Cramping pain in the abdomen."),
    ("bloating", "Bloating", "digestive", "A swollen or full feeling in the stomach."),
    ("heartburn", "Heartburn", "digestive", "A burning feeling in the chest after eating."),
    ("upper_abdominal_pain", "Upper stomach pain", "digestive", "Pain or discomfort just below the ribs."),
    ("loss_of_appetite", "Loss of appetite", "digestive", "Not wanting to eat."),
    ("pain_after_meals", "Pain after meals", "digestive", "Discomfort that follows eating."),
    ("alternating_bowel", "Bowel habits change back and forth", "digestive", "Switching between constipation and diarrhoea."),
    ("relief_after_toilet", "Pain eases after going to the toilet", "digestive", "Cramps improve after a bowel movement."),
    # urgent warning signs
    ("wf_breathing", "Severe difficulty breathing", "warning", "Struggling to breathe or to speak in full sentences."),
    ("wf_chest_pain", "Chest pain or pressure", "warning", "Pain, tightness or pressure in the chest."),
    ("wf_one_side_weakness", "Sudden weakness, numbness or drooping on one side", "warning", "Face, arm or leg on one side; slurred speech."),
    ("wf_confusion", "Confusion, fainting or loss of consciousness", "warning", "Being confused, very drowsy, or passing out."),
    ("wf_thunderclap", "Sudden, severe 'worst ever' headache", "warning", "Reached full strength within about a minute."),
    ("wf_fever_stiff_neck", "Fever with a stiff neck or a rash that does not fade", "warning", "Possible signs of a serious infection."),
    ("wf_head_injury", "Recent head injury", "warning", "A knock or blow to the head in the last few days."),
    ("wf_head_injury_vomit", "Vomiting since a head injury", "warning", "Being sick after a knock to the head."),
    ("wf_deformity", "Limb looks deformed or bone is visible", "warning", "The limb is bent at an odd angle or the skin is broken over a bone."),
    ("wf_numb_cold_limb", "Limb below the injury is numb, pale or cold", "warning", "Possible problem with blood flow or nerves."),
    ("wf_vomit_blood", "Vomiting blood, or black or bloody stools", "warning", "Possible bleeding in the digestive tract."),
    ("wf_severe_abdominal", "Severe stomach pain that is constant and worsening", "warning", "Pain that does not ease and keeps getting worse."),
    ("wf_no_fluids", "Unable to keep any fluids down for over 24 hours", "warning", "Risk of dehydration."),
]

# Duration buckets (index is the encoded value)
DURATIONS = [
    ("lt_1d", "Less than a day"),
    ("1_3d", "1 – 3 days"),
    ("4_7d", "4 – 7 days"),
    ("1_4w", "1 – 4 weeks"),
    ("gt_4w", "More than 4 weeks"),
]

SEVERITIES = ["mild", "moderate", "severe"]

# ---------------------------------------------------------------------------
# Supported prediction outputs ("result categories").
# Each profile is used ONLY to generate synthetic training data (NFR-05).
#   sym:  symptom code -> probability the symptom is present
#   pain: (mean, sd) on 0-10
#   dur:  probability for each duration bucket
#   urgency: default next-step level
# ---------------------------------------------------------------------------
CONDITIONS = {
    # ---- injury ---------------------------------------------------------
    "muscle_strain": {
        "label": "Muscle strain", "category": "injury", "urgency": "self_care",
        "pain": (5, 1.6), "dur": [0.30, 0.40, 0.20, 0.08, 0.02],
        "sym": {"pain_on_movement": .9, "muscle_tightness": .85, "mech_overstretch": .8, "stiffness": .5,
                "reduced_range": .45, "swelling": .2, "bruising": .25, "heard_pop": .1, "mech_impact": .05,
                "mech_twist": .05},
        "summary": "Your answers most closely match the pattern of a pulled or over-stretched muscle.",
        "advice": [
            "Rest the muscle for the first 2–3 days and avoid the activity that caused it.",
            "A cold pack wrapped in a cloth for 15–20 minutes at a time can ease pain and swelling.",
            "Return to gentle movement and stretching as pain allows.",
            "A pharmacist can advise on suitable over-the-counter pain relief.",
        ],
        "see_doctor": ["Pain is not improving after 1–2 weeks", "You cannot use the muscle at all", "There is a lot of bruising or a visible dent in the muscle"],
    },
    "ligament_sprain": {
        "label": "Ligament sprain", "category": "injury", "urgency": "self_care",
        "pain": (6, 1.6), "dur": [0.35, 0.40, 0.17, 0.06, 0.02],
        "sym": {"mech_twist": .9, "swelling": .85, "pain_on_movement": .85, "bruising": .6, "joint_instability": .55,
                "heard_pop": .45, "difficulty_bearing_weight": .5, "reduced_range": .5, "stiffness": .3,
                "mech_impact": .1, "muscle_tightness": .1},
        "summary": "Your answers most closely match the pattern of a sprained (stretched or torn) ligament around a joint.",
        "advice": [
            "Protect the joint and rest it for the first 48–72 hours.",
            "Use a cold pack for 15–20 minutes every 2–3 hours, and keep the joint raised when you can.",
            "A compression bandage may help with swelling — it should not feel tight or cause numbness.",
            "Start gentle movement once the worst pain settles.",
        ],
        "see_doctor": ["You still cannot put weight on it after a few days", "The joint keeps giving way", "Swelling and pain are getting worse instead of better"],
    },
    "contusion": {
        "label": "Contusion (deep bruise)", "category": "injury", "urgency": "self_care",
        "pain": (4.5, 1.5), "dur": [0.40, 0.40, 0.15, 0.04, 0.01],
        "sym": {"mech_impact": .92, "bruising": .9, "swelling": .65, "pain_on_movement": .5, "tenderness_bone": .2,
                "stiffness": .3, "reduced_range": .25, "muscle_tightness": .15, "mech_twist": .05},
        "summary": "Your answers most closely match the pattern of a bruise to the muscle or soft tissue from a knock or fall.",
        "advice": [
            "Rest the area and apply a wrapped cold pack in the first 48 hours.",
            "Keep the area raised to reduce swelling.",
            "Bruising usually changes colour and fades over 1–2 weeks.",
        ],
        "see_doctor": ["The area becomes very swollen, hard or increasingly painful", "Pain is directly over a bone and does not settle", "You cannot move the area normally after a few days"],
    },
    "overuse_tendinopathy": {
        "label": "Overuse tendon pain", "category": "injury", "urgency": "routine",
        "pain": (4, 1.5), "dur": [0.02, 0.08, 0.20, 0.40, 0.30],
        "sym": {"gradual_onset_activity": .9, "stiffness": .75, "pain_on_movement": .8, "reduced_range": .3,
                "swelling": .2, "muscle_tightness": .3, "mech_overstretch": .15},
        "summary": "Your answers most closely match the pattern of tendon irritation from repeated activity.",
        "advice": [
            "Reduce, rather than completely stop, the activity that triggers the pain.",
            "Gradual strengthening exercises usually help — a physiotherapist can guide this.",
            "Check your technique, footwear or equipment for the activity involved.",
        ],
        "see_doctor": ["Pain has lasted more than 6 weeks despite rest", "Pain wakes you at night", "There is sudden severe pain or a snapping feeling"],
    },
    # ---- headache -------------------------------------------------------
    "tension_headache": {
        "label": "Tension-type headache", "category": "headache", "urgency": "self_care",
        "pain": (4, 1.4), "dur": [0.45, 0.30, 0.12, 0.08, 0.05],
        "sym": {"band_pressure": .9, "neck_tension": .7, "fatigue": .3, "light_sensitivity": .15, "throbbing_pain": .1,
                "one_sided_pain": .1, "nausea": .05},
        "summary": "Your answers most closely match the pattern of a tension-type headache.",
        "advice": [
            "Drink water regularly and try not to skip meals.",
            "Take short breaks from screens and gently stretch your neck and shoulders.",
            "Regular sleep and stress-reducing activity can lower how often these happen.",
        ],
        "see_doctor": ["Headaches are becoming more frequent or more severe", "You need pain relief on more than a few days a week", "Headaches started after age 50 or feel different from usual"],
    },
    "migraine_like": {
        "label": "Migraine-type headache", "category": "headache", "urgency": "routine",
        "pain": (7, 1.4), "dur": [0.55, 0.35, 0.06, 0.03, 0.01],
        "sym": {"throbbing_pain": .85, "one_sided_pain": .75, "light_sensitivity": .85, "nausea": .65, "visual_aura": .35,
                "worse_activity": .7, "vomiting": .2, "fatigue": .3, "band_pressure": .1},
        "summary": "Your answers most closely match the pattern of a migraine-type headache.",
        "advice": [
            "Rest in a quiet, dark room and stay hydrated.",
            "Keep a diary of headaches and possible triggers (sleep, food, stress, screens).",
            "If headaches recur, a doctor can discuss treatment options with you.",
        ],
        "see_doctor": ["This is your first headache like this", "Attacks are getting more frequent", "Aura lasts longer than an hour or comes with weakness"],
    },
    "sinus_headache": {
        "label": "Sinus-related headache", "category": "headache", "urgency": "self_care",
        "pain": (4.5, 1.5), "dur": [0.10, 0.35, 0.35, 0.15, 0.05],
        "sym": {"facial_pressure": .9, "nasal_congestion": .8, "worse_bending": .7, "runny_nose": .5, "fever": .2,
                "fatigue": .3, "band_pressure": .15, "cough": .2},
        "summary": "Your answers most closely match the pattern of a headache linked to blocked or inflamed sinuses.",
        "advice": [
            "Steam inhalation or saline nasal rinses can help clear congestion.",
            "Rest and drink plenty of fluids.",
            "A pharmacist can advise on decongestant or pain-relief options suitable for you.",
        ],
        "see_doctor": ["Symptoms last more than 10 days", "You have a high temperature or severe facial pain", "Swelling or redness appears around the eyes"],
    },
    # ---- respiratory ----------------------------------------------------
    "common_cold": {
        "label": "Common cold", "category": "respiratory", "urgency": "self_care",
        "pain": (2.5, 1.3), "dur": [0.10, 0.45, 0.35, 0.09, 0.01],
        "sym": {"runny_nose": .85, "nasal_congestion": .8, "sore_throat": .7, "sneezing": .65, "cough": .55,
                "fatigue": .35, "fever": .15, "body_aches": .15, "chills": .05, "sudden_onset": .15},
        "summary": "Your answers most closely match the pattern of a common cold.",
        "advice": [
            "Rest, drink plenty of fluids and keep warm.",
            "Most colds improve within 7–10 days.",
            "Wash your hands often to avoid passing it on.",
        ],
        "see_doctor": ["Symptoms last more than 3 weeks", "You have a high temperature that does not come down", "You have a long-term condition such as asthma or diabetes and feel worse"],
    },
    "influenza_like": {
        "label": "Flu-like illness", "category": "respiratory", "urgency": "routine",
        "pain": (5, 1.5), "dur": [0.20, 0.50, 0.25, 0.05, 0.0],
        "sym": {"fever": .9, "body_aches": .85, "chills": .75, "fatigue": .85, "sudden_onset": .8, "cough": .7,
                "sore_throat": .45, "runny_nose": .3, "nasal_congestion": .3, "sneezing": .1},
        "summary": "Your answers most closely match the pattern of a flu-like illness.",
        "advice": [
            "Rest at home and drink plenty of fluids.",
            "Stay away from others where possible until you feel better.",
            "Most people recover in about a week; tiredness can last longer.",
        ],
        "see_doctor": ["You are pregnant, over 65, or have a long-term condition", "Symptoms are not improving after 7 days", "You feel short of breath or develop chest pain (seek urgent care)"],
    },
    "allergic_rhinitis": {
        "label": "Allergic rhinitis (hay-fever pattern)", "category": "respiratory", "urgency": "self_care",
        "pain": (1, 1.0), "dur": [0.05, 0.15, 0.20, 0.30, 0.30],
        "sym": {"sneezing": .9, "itchy_eyes": .85, "runny_nose": .85, "trigger_exposure": .8, "nasal_congestion": .6,
                "cough": .15, "sore_throat": .1, "fatigue": .2},
        "summary": "Your answers most closely match the pattern of an allergic reaction affecting the nose and eyes.",
        "advice": [
            "Try to reduce exposure to the trigger (pollen, dust, pet hair).",
            "Showering and changing clothes after being outside can help in pollen season.",
            "A pharmacist can advise on suitable allergy-relief options.",
        ],
        "see_doctor": ["Symptoms affect your sleep or daily life", "You also have wheezing or chest tightness", "Over-the-counter options have not helped"],
    },
    # ---- digestive ------------------------------------------------------
    "gastroenteritis_like": {
        "label": "Stomach bug (gastroenteritis pattern)", "category": "digestive", "urgency": "self_care",
        "pain": (4.5, 1.6), "dur": [0.35, 0.50, 0.12, 0.03, 0.0],
        "sym": {"diarrhoea": .9, "nausea": .8, "vomiting": .7, "abdominal_cramps": .75, "loss_of_appetite": .6,
                "fever": .35, "fatigue": .4, "bloating": .2, "body_aches": .2},
        "summary": "Your answers most closely match the pattern of a stomach bug.",
        "advice": [
            "Drink small sips of fluid often to avoid dehydration.",
            "Eat when you feel able to; plain foods are easiest.",
            "Wash hands well and avoid preparing food for others until 48 hours after symptoms stop.",
        ],
        "see_doctor": ["Symptoms last more than 7 days", "You show signs of dehydration (very little urine, dizziness)", "There is blood in your stool (seek urgent care)"],
    },
    "indigestion_like": {
        "label": "Indigestion / acid reflux pattern", "category": "digestive", "urgency": "self_care",
        "pain": (3.5, 1.4), "dur": [0.15, 0.20, 0.20, 0.25, 0.20],
        "sym": {"heartburn": .85, "upper_abdominal_pain": .75, "pain_after_meals": .8, "bloating": .5, "nausea": .35,
                "loss_of_appetite": .2},
        "summary": "Your answers most closely match the pattern of indigestion or acid reflux.",
        "advice": [
            "Eat smaller meals and avoid eating within 3 hours of bedtime.",
            "Notice whether spicy, fatty food, caffeine or alcohol make it worse.",
            "Raising the head of your bed slightly can help night-time symptoms.",
        ],
        "see_doctor": ["Symptoms happen most days for 3 weeks or more", "You have difficulty swallowing or unexplained weight loss", "Over-the-counter remedies do not help"],
    },
    "ibs_like": {
        "label": "Irritable bowel pattern", "category": "digestive", "urgency": "routine",
        "pain": (4, 1.5), "dur": [0.01, 0.04, 0.10, 0.35, 0.50],
        "sym": {"alternating_bowel": .85, "bloating": .8, "abdominal_cramps": .8, "relief_after_toilet": .75,
                "diarrhoea": .4, "nausea": .15, "fatigue": .25, "pain_after_meals": .3},
        "summary": "Your answers most closely match a long-running irritable bowel pattern.",
        "advice": [
            "Keep a food and symptom diary to look for triggers.",
            "Regular meals, enough water and regular activity often help.",
            "A doctor can confirm the cause and rule out other conditions — book a routine appointment.",
        ],
        "see_doctor": ["You have unexplained weight loss", "There is bleeding from the bottom", "Symptoms started after age 50 or are changing"],
    },
}

URGENCY_LEVELS = {
    "emergency": "Seek emergency care now",
    "urgent": "Get medical help today",
    "soon": "Book an appointment in the next few days",
    "routine": "Consider a routine appointment if it does not improve",
    "self_care": "Usually manageable with self-care",
}
