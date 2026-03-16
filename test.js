const API_KEY = 'AIzaSyA-bTotKP2DVSMUOwFYeGbag9dryzkUhaQ'; // <-- Вставь ключ сюда

async function checkModels() {
  console.log('🔍 Google серверінен қолжетімді модельдер тізімін сұраудамыз...\n');
  
  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${API_KEY}`);
    const data = await response.json();

    if (data.error) {
      console.error('Қате:', data.error.message);
      return;
    }

    // Фильтруем только те модели, которые умеют генерировать контент (generateContent)
    const validModels = data.models.filter(m => 
      m.supportedGenerationMethods && m.supportedGenerationMethods.includes('generateContent')
    );

    console.log('✅ Сенің кілтіңе рұқсат етілген нақты модельдер (System Names):');
    validModels.forEach(m => {
      // Выводим системное имя и описание
      console.log(`- ${m.name.replace('models/', '')} (${m.displayName})`);
    });

  } catch (error) {
    console.error('Желілік қате:', error);
  }
}

checkModels();