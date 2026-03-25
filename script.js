const bibleBooks = [
    "Genesis", "Exodus", "Leviticus", "Numbers", "Deuteronomy", "Joshua", "Judges", "Ruth", "1 Samuel", "2 Samuel",
    "1 Kings", "2 Kings", "1 Chronicles", "2 Chronicles", "Ezra", "Nehemiah", "Esther", "Job", "Psalms", "Proverbs",
    "Ecclesiastes", "Song of Solomon", "Isaiah", "Jeremiah", "Lamentations", "Ezekiel", "Daniel", "Hosea", "Joel", "Amos",
    "Obadiah", "Jonah", "Micah", "Nahum", "Habakkuk", "Zephaniah", "Haggai", "Zechariah", "Malachi", "Matthew",
    "Mark", "Luke", "John", "Acts", "Romans", "1 Corinthians", "2 Corinthians", "Galatians", "Ephesians", "Philippians",
    "Colossians", "1 Thessalonians", "2 Thessalonians", "1 Timothy", "2 Timothy", "Titus", "Philemon", "Hebrews", "James", "1 Peter",
    "2 Peter", "1 John", "2 John", "3 John", "Jude", "Revelation"
];

const CSV_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vRRvbf3kNJeW03FLJ6H44JAyJS90QURZiI-FB3NOD9Rc9W-SdBO-vMpI1LGnW0Jk9erU0c32U4VT5Ce/pub?output=csv";

let scripturesDatabase = {};
let isPlanLoaded = false;

document.addEventListener('DOMContentLoaded', async () => {
    const getVerseBtn = document.getElementById('fetch-scripture-btn');
    const verseContainer = document.getElementById('scripture-container');
    const scriptureContent = document.getElementById('scripture-content');
    const loader = document.getElementById('loader');
    const verseReference = document.getElementById('scripture-reference');
    const verseCuv = document.getElementById('cuv-verses');
    const verseNiv = document.getElementById('niv-verses');
    const errorMessage = document.getElementById('error-message');

    // Disable button while loading CSV
    const originalBtnText = getVerseBtn.innerHTML;
    getVerseBtn.innerHTML = '<span class="btn-text">讀取每日計劃 Loading Plan...</span>';
    getVerseBtn.style.pointerEvents = 'none';

    try {
        const response = await fetch(CSV_URL);
        if (!response.ok) throw new Error("Could not fetch CSV");
        const csvText = await response.text();
        
        // Parse CSV
        const rows = csvText.trim().split('\n');
        for (let i = 1; i < rows.length; i++) { // Skip header
            const cols = rows[i].split(',');
            if (cols.length >= 5 && cols[0].trim() !== '') {
                const dateParts = new Date(cols[0]); // e.g. "12/30/25"
                if (!isNaN(dateParts)) {
                    const m = String(dateParts.getMonth() + 1).padStart(2, '0');
                    const d = String(dateParts.getDate()).padStart(2, '0');
                    const dateKey = `${m}-${d}`;

                    const book_en = cols[2].trim();
                    const chapter = cols[3].trim();
                    const book_zh = cols[4].trim();
                    const book_id = bibleBooks.indexOf(book_en) + 1;

                    scripturesDatabase[dateKey] = { book_en, chapter, book_zh, book_id };
                }
            }
        }
        isPlanLoaded = Object.keys(scripturesDatabase).length > 0;
    } catch (err) {
        console.error("Failed to load CSV:", err);
    }
    
    // Restore button after CSV is loaded (or failed)
    getVerseBtn.innerHTML = originalBtnText;
    getVerseBtn.style.pointerEvents = 'auto';

    const today = new Date();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    
    // Evaluate target dateKey inside the click event so that it has the populated database
    getVerseBtn.addEventListener('click', async () => {
        if (!isPlanLoaded) {
            alert("No scripture plan available or could not connect to Google Sheets.");
            return;
        }

        const availableDates = Object.keys(scripturesDatabase);
        // Fallback to the first date if today's date doesn't exist in the plan
        const dateKey = scripturesDatabase[`${month}-${day}`] ? `${month}-${day}` : availableDates[0];
        
        const verseData = scripturesDatabase[dateKey];
        if (!verseData || !verseData.book_id) {
            alert("Reading plan is improperly formatted for this date.");
            return;
        }

        // Disable button and show loading state
        const originalText = getVerseBtn.innerHTML;
        getVerseBtn.innerHTML = '<span class="btn-text">讀取中 Loading...</span>';
        getVerseBtn.style.pointerEvents = 'none';
        
        verseContainer.classList.remove('hidden');
        loader.classList.remove('hidden');
        scriptureContent.classList.add('hidden');
        errorMessage.classList.add('hidden');

        try {
            // Fetch CUV and NIV in parallel
            const [cuvRes, nivRes] = await Promise.all([
                fetch(`https://bolls.life/get-chapter/CUV/${verseData.book_id}/${verseData.chapter}/`),
                fetch(`https://bolls.life/get-chapter/NIV/${verseData.book_id}/${verseData.chapter}/`)
            ]);

            if (!cuvRes.ok || !nivRes.ok) throw new Error("API response error");

            const cuvBody = await cuvRes.json();
            const nivBody = await nivRes.json();

            // Format texts
            const parseVerseText = (verses) => {
                return verses.map(v => `<div class="verse-item"><span class="verse-num">${v.verse}</span><span class="verse-text">${v.text}</span></div>`).join('');
            };

            verseCuv.innerHTML = parseVerseText(cuvBody);
            verseNiv.innerHTML = parseVerseText(nivBody);
            // Display Chinese first, English second
            verseReference.textContent = `${verseData.book_zh} ${verseData.chapter} / ${verseData.book_en} ${verseData.chapter}`;

            // Hide loader and show content
            loader.classList.add('hidden');
            scriptureContent.classList.remove('hidden');
            getVerseBtn.style.display = 'none';
        } catch (error) {
            // Restore button and show error
            getVerseBtn.innerHTML = originalText;
            getVerseBtn.style.pointerEvents = 'auto';
            
            loader.classList.add('hidden');
            errorMessage.classList.remove('hidden');
            console.error(error);
        }
    });
});
