(async () => {
    const URL ="https://teachablemachine.withgoogle.com/models/xQ20quhAc/";

    // --- Sounds for each class ---
    const sounds = {
        "voorlezen": new Audio("my_sounds/voorlezen.mp3"),
        "muziek": new Audio("my_sounds/muziek.mp3")

    };



    

    // --- Images for each class ---
    const images = {
        "voorlezen": "my_images/mondje_open.png",
        "muziek": "my_images/mondje_open.png"
    };

    // --- Detection parameters ---
    const confidenceThreshold = 0.8;   // trigger at 80%+
    const cooldown = 3000;             // 3 seconds cooldown per class
    const bufferSize = 5;              // smooth probabilities

    const predictionBuffer = {};
    const lastPlayed = {};
    let currentDetectedClass = null;
    let running = false;

    // --- DOM Elements ---
    const predictionText = document.getElementById("prediction");
    const imageDiv = document.getElementById("image-display");
    const debugDiv = document.getElementById("debug");
    const volumeBar = document.getElementById("volume-bar");

    // Initial neutral display
    predictionText.innerText = "Loading model…";

    // --- Load the Teachable Machine model ---
    let recognizer;
    try {
        recognizer = speechCommands.create(
            'BROWSER_FFT',
            undefined,
            URL + "model.json",
            URL + "metadata.json"
        );
        await recognizer.ensureModelLoaded();
        console.log("Model loaded");
        predictionText.innerText = "Model loaded. Click Start.";
    } catch (err) {
        console.error("Failed to load model:", err);
        predictionText.innerText = "Failed to load model";
        return;
    }

    // --- Start microphone button ---
    document.getElementById("start").addEventListener("click", async () => {
        if (running) return;



        try {
            await recognizer.listen(result => {
                const scores = Array.from(result.scores);
                const classNames = recognizer.wordLabels();

                // --- Filter target classes (ignore Neutral / background_noise) ---
                const targetScores = [];
                const targetNames = [];
                for (let i = 0; i < classNames.length; i++) {
                    const name = classNames[i];
                    if (name !== "Neutral" && name !== "background_noise") {
                        // Only include probabilities above threshold
                        if (scores[i] >= confidenceThreshold) {
                            targetScores.push(scores[i]);
                            targetNames.push(name);
                        }
                    }
                }

                // --- If no target classes above threshold, keep last image ---
                if (targetScores.length === 0) {
                    predictionText.innerText = "No detection";
                    currentDetectedClass = null;
                    return;
                }

                // --- Find highest probability among target classes ---
                let highestIndex = 0;
                for (let i = 1; i < targetScores.length; i++) {
                    if (targetScores[i] > targetScores[highestIndex]) highestIndex = i;
                }

                const className = targetNames[highestIndex];
                const prob = targetScores[highestIndex];

                // --- Smooth probabilities ---
                if (!predictionBuffer[className]) predictionBuffer[className] = [];
                predictionBuffer[className].push(prob);
                if (predictionBuffer[className].length > bufferSize) predictionBuffer[className].shift();
                const avgProb = predictionBuffer[className].reduce((a,b)=>a+b,0)/predictionBuffer[className].length;

                const now = Date.now();

                // --- Trigger if avgProb >= threshold ---
                if (avgProb >= confidenceThreshold) {
                    if (!lastPlayed[className] || now - lastPlayed[className] > cooldown) {
                        if (sounds[className]) sounds[className].play();
                        imageDiv.innerHTML = `<img src="${images[className]}" alt="${className}">`;
                        currentDetectedClass = className;
                        lastPlayed[className] = now;
                    }
                    predictionText.innerText = `Detected: ${className} (${(avgProb*100).toFixed(1)}%)`;
                }

                // --- Debug display of all probabilities ---
                debugDiv.innerHTML = classNames.map((n,i) => `${n}: ${(scores[i]*100).toFixed(1)}%`).join(" | ");

            }, { probabilityThreshold: 0.01 });

            running = true;
            predictionText.innerText = "Listening…";
        } catch(err) {
            console.error("Microphone access failed:", err);
            predictionText.innerText = "Microphone access denied";
        }
    });

})();