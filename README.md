# 🛒 TrafficShop

TrafficShop is an online grocery platform that integrates **visual nutrition labeling** and an **AI assistant** to help Vietnamese online grocery shoppers make healthier, more informed choices. Building on user-centered design and AI, TrafficShop combines traffic-light nutrient labels with a conversational agent for personalized guidance.

---

## ✨ Project Highlights  

- **Four visualization modes** on each product: Traffic Light Labels, Bar Charts, Pie Charts, Polar Charts  
- **Behavioral impact study** showing the presence of traffic-light labels reduce unhealthy nutrient selections  
- **Integrated AI shop assistant** that answers from the store's own product data and label rules, filters products, and checks the cart  
- **Empirical user studies** (N=24, 22, 21) demonstrating perceived usefulness, usability (SUS = 77.4), and high AI helpfulness  
- **Prototype built** with React.js frontend, Node.js/Express.js backend and MySQL database

---

## 📚 Publication  

- **"TrafficShop: Designing Visual Nutrition Support with AI Assistance for Online Grocery Shoppers in Vietnam"**  
- Submitting to *International Journal of Human-Computer Studies*.  
- Traffic-light labels & AI assistant evaluated across three user studies
- Empirical evidence on visualization preferences, behavioral influence, and UX implications

---

## 👨‍💻 Contributors

- **Nguyen Viet Hoang Nam** (Project Lead, Web Developer, Data Processing)   
- **Tran Bao Tu** (UI/UX Designer, Poster, Slides Creator)  
- **Nguyen Song Huy** (AI Integration)  
- **Dr. Vi Chi Thanh** (Research Supervisor & Guidance)   

---

## 🧠 Technologies Used

| Area               | Tech Stack                                              |
|--------------------|---------------------------------------------------------|
| Visualization      | React.js, Chart.js, Bootstrap                           |
| AI & Backend       | Node.js, Express, Vercel AI SDK, Gemini                 |
| Data Processing    | Plain JavaScript catalogue adapters (Tesco UK groceries CSV, Open Food Facts via MySQL) |
| Deployment & Tools | GitHub, Vercel, FilessIO (DB)                           |

---

## 📦 Data Source 

The catalogue comes from a configurable source. Set `CATALOGUE_SOURCE` to `tesco` or `openfood`.

- **Tesco UK groceries** (`tesco`): the Kaggle dataset by Crawl Feeds (CC0), read from `server/data/tesco_groceries_dataset.csv`. English names and GBP prices; read-only.
- **Open Food Facts** (`openfood`): the Open Food Facts dataset on Kaggle, stored in MySQL (`datafood/openfood.sql`). Mostly French names, no prices.

Some Tesco UK products use photos from [Open Food Facts](https://world.openfoodfacts.org), licensed under CC BY-SA.

---

## ⭐ Support This Project

If **TrafficShop** inspires your work or study:

- 🌟 Please consider giving this repository a **star** on [GitHub](https://github.com/nvhnam/TrafficShop).
- 📄 Cite our upcoming paper in your research (updating)
- 📨 Contribute ideas or fork & PR improvements

> 🆓 The **TrafficShop** is free to use for research and educational purposes **with proper citation**. Commercial use or redistribution is **not permitted**.

---

## 🚀 Features

- 🖼️ **Product Pages** with four nutrition visualizations  
- 💷 **Prices** on the shop cards, the product page and the cart, with a total per currency (for sources that have prices)  
- 🧠 **AI Shop Assistant** on the product list, product and cart pages:
  - Daily energy targets from a personal profile  
  - Product filtering by food group and traffic-light colours  
  - Questions about any product, answered from the store's own data  
  - A cart check against the daily targets  
  - Every reply checked against the store's data before it is shown  
- 🌐 **English and Vietnamese** interface; the assistant answers in the shop's language  
- ⚡ **Real-time interaction** and smooth, mobile-friendly UI  
- 🔍 **Behavioral insights** captured via the analyzed SUS and user studies  

---

## 🛠️ Getting Started

### Clone & install
<pre>
git clone https://github.com/nvhnam/TrafficShop.git
cd TrafficShop
</pre>  

### Import the sample data
Make sure you have MySQL running, then create a database and load the SQL file (users, carts, records and the Open Food Facts rows): 
<pre>
# in your MySQL client shell
CREATE DATABASE TrafficShop;
EXIT;
# back in your terminal
mysql -u your_user -p TrafficShop < datafood/openfood.sql
</pre>

### Start the backend (Node.js / Express)
<pre>
cd server
npm install
# configure your .env with DB credentials, CATALOGUE_SOURCE (tesco or openfood) and any API keys
npm start          
</pre>
   
### Start the frontend (React.js)   
<pre>
cd ../client
npm install
npm start
</pre>

---

## 📈 Future Work

- Mobile & AR integration for on-the-go nutrient overlays
- Expanded local database with authentic Vietnamese product labels
- Longitudinal field study in real e-commerce platforms
- Enhanced AI: deeper personalization, voice interface

---

## 📩 Contact

For questions or collaborations:

- 📧 Email: nvhnam01@gmail.com
- 👨‍💻 Portfolio: https://nguyenviethoangnam.vercel.app/
- 📝 LinkedIn: https://www.linkedin.com/in/nvhnam01/
