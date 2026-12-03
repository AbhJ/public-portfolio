/* Goodreads books data — baked snapshot for instant load on file://
   and as a fallback when CORS proxies are flaky. main.js will
   replace this snapshot with live data the moment a fetch succeeds.
   Books filtered to non-manga authors only (manga lives in its own
   MAL-fed section). meta.avgRating includes manga to match the
   number Goodreads shows on the profile page.
   Synced from a full "My Books" export on 2026-12-03. Goodreads' PDF export
   omits star ratings, so those are set by hand (Fastlane 5★, Naval 5★). */
window.ABJ_BOOKS_DATA = {
  "updated": "2026-12-03-r2",
  "meta": {
    "totalRead": 102,
    "currentlyReading": 7,
    "avgRating": 4.37,
    "planToRead": 32
  },
  "currentlyReading": [
    {
      "id": "6667514",
      "title": "The Checklist Manifesto: How to Get Things Right",
      "displayTitle": "The Checklist Manifesto",
      "author": "Atul Gawande",
      "image": "https://i.gr-assets.com/images/S/compressed.photo.goodreads.com/books/1647403235l/6667514.jpg"
    },
    {
      "id": "40097951",
      "title": "The Silent Patient",
      "displayTitle": "The Silent Patient",
      "author": "Alex Michaelides",
      "image": "https://i.gr-assets.com/images/S/compressed.photo.goodreads.com/books/1668782119l/40097951.jpg"
    },
    {
      "id": "66863",
      "title": "Only the Paranoid Survive: How to Exploit the Crisis Points that Challenge Every Company and Career",
      "displayTitle": "Only the Paranoid Survive",
      "author": "Andrew S. Grove",
      "image": "https://i.gr-assets.com/images/S/compressed.photo.goodreads.com/books/1757789693l/66863.jpg"
    },
    {
      "id": "34728838",
      "title": "Fundamental Analysis - Part 1",
      "displayTitle": "Fundamental Analysis - Part 1",
      "author": "Zerodha Varsity",
      "image": "https://i.gr-assets.com/images/S/compressed.photo.goodreads.com/books/1490792381l/34728838.jpg",
      "rating": 5
    },
    {
      "id": "13496",
      "title": "A Game of Thrones (A Song of Ice and Fire, #1)",
      "displayTitle": "A Game of Thrones (A Song of Ice and Fire, #1)",
      "author": "George R.R. Martin",
      "image": "https://i.gr-assets.com/images/S/compressed.photo.goodreads.com/books/1562726234l/13496.jpg",
      "rating": 4
    },
    {
      "id": "11084145",
      "title": "Steve Jobs",
      "displayTitle": "Steve Jobs",
      "author": "Walter Isaacson",
      "image": "https://i.gr-assets.com/images/S/compressed.photo.goodreads.com/books/1511288482l/11084145.jpg"
    }
  ],
  "books": [
    {
      "id": "18872437",
      "title": "The Millionaire Fastlane: Crack the Code to Wealth and Live Rich for a Lifetime!",
      "displayTitle": "The Millionaire Fastlane",
      "author": "M.J. DeMarco",
      "image": "assets/books/millionaire-fastlane.jpg",
      "rating": 5,
      "ratedAt": "Mon, 30 Nov 2026 00:00:00 +0000"
    },
    {
      "id": "54898389",
      "title": "The Almanack of Naval Ravikant: A Guide to Wealth and Happiness",
      "displayTitle": "The Almanack of Naval Ravikant",
      "author": "Eric Jorgenson",
      "image": "assets/books/almanack-of-naval-ravikant.jpg",
      "rating": 5,
      "ratedAt": "Mon, 26 Oct 2026 00:00:00 +0000"
    },
    {
      "id": "128713713",
      "title": "Building a Non-Anxious Life",
      "displayTitle": "Building a Non-Anxious Life",
      "author": "John Delony",
      "image": "https://i.gr-assets.com/images/S/compressed.photo.goodreads.com/books/1686017329l/128713713.jpg",
      "rating": 5,
      "ratedAt": "Fri, 3 Jul 2026 00:00:00 +0000"
    },
    {
      "id": "3735293",
      "title": "Clean Code: A Handbook of Agile Software Craftsmanship",
      "displayTitle": "Clean Code",
      "author": "Robert C. Martin",
      "image": "https://i.gr-assets.com/images/S/compressed.photo.goodreads.com/books/1436202607l/3735293.jpg",
      "rating": 4,
      "ratedAt": "Wed, 10 Jun 2026 00:00:00 +0000"
    },
    {
      "id": "54109255",
      "title": "System Design Interview – An insider's guide",
      "displayTitle": "System Design Interview – An insider's guide",
      "author": "Alex Xu",
      "image": "https://i.gr-assets.com/images/S/compressed.photo.goodreads.com/books/1592265780l/54109255.jpg",
      "rating": 5,
      "ratedAt": "Wed, 25 Mar 2026 00:00:00 +0000"
    },
    {
      "id": "10534",
      "title": "The Art of War",
      "displayTitle": "The Art of War",
      "author": "Sun Tzu",
      "image": "https://i.gr-assets.com/images/S/compressed.photo.goodreads.com/books/1630683326l/10534.jpg",
      "rating": 5,
      "ratedAt": "Tue, 3 Dec 2024 00:00:00 +0000"
    },
    {
      "id": "49099937",
      "title": "No Rules Rules: Netflix and the Culture of Reinvention",
      "displayTitle": "No Rules Rules",
      "author": "Reed Hastings",
      "image": "https://i.gr-assets.com/images/S/compressed.photo.goodreads.com/books/1595815356l/49099937.jpg",
      "rating": 5,
      "ratedAt": "Wed, 16 Oct 2024 00:00:00 +0000"
    },
    {
      "id": "38242135",
      "title": "AI Superpowers: China, Silicon Valley, and the New World Order",
      "displayTitle": "AI Superpowers",
      "author": "Kai-Fu Lee",
      "image": "https://i.gr-assets.com/images/S/compressed.photo.goodreads.com/books/1521228712l/38242135.jpg",
      "rating": 5,
      "ratedAt": "Sat, 13 Jan 2024 00:00:00 +0000"
    },
    {
      "id": "39664",
      "title": "Rita Hayworth and Shawshank Redemption",
      "displayTitle": "Rita Hayworth and Shawshank Redemption",
      "author": "Stephen  King",
      "image": "https://i.gr-assets.com/images/S/compressed.photo.goodreads.com/books/1315100686l/39664.jpg",
      "rating": 5,
      "ratedAt": "Mon, 7 Feb 2022 00:00:00 +0000"
    },
    {
      "id": "69571",
      "title": "Rich Dad Poor Dad: What the Rich Teach Their Kids About Money—That the Poor and Middle Class Do Not!",
      "displayTitle": "Rich Dad Poor Dad",
      "author": "Robert T. Kiyosaki",
      "image": "https://i.gr-assets.com/images/S/compressed.photo.goodreads.com/books/1757619021l/69571.jpg",
      "rating": 4,
      "ratedAt": "Sat, 5 Feb 2022 00:00:00 +0000"
    },
    {
      "id": "18050143",
      "title": "Zero to One: Notes on Startups, or How to Build the Future",
      "displayTitle": "Zero to One",
      "author": "Peter Thiel",
      "image": "https://i.gr-assets.com/images/S/compressed.photo.goodreads.com/books/1630663027l/18050143.jpg",
      "rating": 4,
      "ratedAt": "Fri, 1 Oct 2021 00:00:00 +0000"
    },
    {
      "id": "102868",
      "title": "A Study in Scarlet (Sherlock Holmes, #1)",
      "displayTitle": "A Study in Scarlet (Sherlock Holmes, #1)",
      "author": "Arthur Conan Doyle",
      "image": "https://i.gr-assets.com/images/S/compressed.photo.goodreads.com/books/1519031842l/102868.jpg",
      "rating": 5,
      "ratedAt": "Sat, 18 Sep 2021 00:00:00 +0000"
    },
    {
      "id": "23692271",
      "title": "Sapiens: A Brief History of Humankind",
      "displayTitle": "Sapiens",
      "author": "Yuval Noah Harari",
      "image": "https://i.gr-assets.com/images/S/compressed.photo.goodreads.com/books/1703329310l/23692271.jpg",
      "rating": 5,
      "ratedAt": "Thu, 16 Sep 2021 00:00:00 +0000"
    },
    {
      "id": "106835",
      "title": "The Intelligent Investor",
      "displayTitle": "The Intelligent Investor",
      "author": "Benjamin Graham",
      "image": "https://i.gr-assets.com/images/S/compressed.photo.goodreads.com/books/1409602421l/106835.jpg",
      "rating": 4,
      "ratedAt": "Thu, 1 Apr 2021 00:00:00 +0000"
    },
    {
      "id": "1052",
      "title": "The Richest Man in Babylon",
      "displayTitle": "The Richest Man in Babylon",
      "author": "George S. Clason",
      "image": "https://i.gr-assets.com/images/S/compressed.photo.goodreads.com/books/1348336780l/1052.jpg",
      "rating": 4,
      "ratedAt": "Mon, 1 Feb 2021 00:00:00 +0000"
    },
    {
      "id": "33561786",
      "title": "Attitude Is Everything: Change Your Attitude ... Change Your Life!",
      "displayTitle": "Attitude Is Everything",
      "author": "Jeff Keller",
      "image": "https://i.gr-assets.com/images/S/compressed.photo.goodreads.com/books/1482649723l/33561786.jpg",
      "rating": 3
    },
    {
      "id": "6314763",
      "title": "Orange Is the New Black",
      "displayTitle": "Orange Is the New Black",
      "author": "Piper Kerman",
      "image": "https://i.gr-assets.com/images/S/compressed.photo.goodreads.com/books/1320520714l/6314763.jpg",
      "rating": 3
    },
    {
      "id": "4865",
      "title": "How to Win Friends & Influence People",
      "displayTitle": "How to Win Friends & Influence People",
      "author": "Dale Carnegie",
      "image": "https://i.gr-assets.com/images/S/compressed.photo.goodreads.com/books/1442726934l/4865.jpg",
      "rating": 2
    },
    {
      "id": "3869",
      "title": "A Brief History of Time",
      "displayTitle": "A Brief History of Time",
      "author": "Stephen W. Hawking",
      "image": "https://i.gr-assets.com/images/S/compressed.photo.goodreads.com/books/1333578746l/3869.jpg",
      "rating": 1
    },
    {
      "id": "1134122",
      "title": "The Power of Positive Thinking",
      "displayTitle": "The Power of Positive Thinking",
      "author": "Norman Vincent Peale",
      "image": "https://i.gr-assets.com/images/S/compressed.photo.goodreads.com/books/1587724137l/1134122.jpg",
      "rating": 1
    },
    {
      "id": "18144590",
      "title": "The Alchemist",
      "displayTitle": "The Alchemist",
      "author": "Paulo Coelho",
      "image": "https://i.gr-assets.com/images/S/compressed.photo.goodreads.com/books/1654371463l/18144590.jpg",
      "rating": 1
    },
    {
      "id": "34388246",
      "title": "Inside Chanakya's Mind : Aanvikshiki And: Aanvikshiki and the Art of Thinking",
      "displayTitle": "Inside Chanakya's Mind",
      "author": "Radhakrishnan Pillai",
      "image": "https://i.gr-assets.com/images/S/compressed.photo.goodreads.com/books/1487960699l/34388246.jpg",
      "rating": 1
    }
  ]
};
