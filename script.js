// Variables globales pour stocker les données
let allData = [];
let filteredData = [];
let charts = {};

// Nom du fichier CSV (à adapter selon ton fichier)
const CSV_FILE = 'Dash Commande Sync - Dataclean commandes (1).csv';

// Charger les données au démarrage
document.addEventListener('DOMContentLoaded', () => {
    loadCSVData();
});

// Fonction pour charger le CSV
function loadCSVData() {
    console.log('Chargement du fichier CSV...');
    
    Papa.parse(CSV_FILE, {
        download: true,
        header: true,
        dynamicTyping: false,
        skipEmptyLines: true,
        complete: function(results) {
            console.log('CSV chargé avec succès !', results.data.length, 'lignes');
            allData = results.data;
            filteredData = allData;
            
            // Nettoyer et préparer les données
            processData();
            
            // Afficher les stats
            updateStats();
            
            // Créer les graphiques
            createCharts();
            
            // Remplir les filtres
            populateFilters();
            
            // Mettre à jour la date
            document.getElementById('dataLoaded').textContent = new Date().toLocaleString('fr-FR');
        },
        error: function(error) {
            console.error('Erreur lors du chargement du CSV:', error);
            alert('❌ Erreur : Impossible de charger le fichier CSV. Vérifiez que le fichier "' + CSV_FILE + '" est bien dans le même dossier.');
        }
    });
}

// Fonction pour nettoyer et préparer les données
function processData() {
    allData = allData.filter(row => {
        // Exclure les lignes vides
        if (!row['Order ID'] || row['Order ID'].trim() === '') return false;
        
        // Exclure Retailer = Bellissimo ou ekwip
        const retailer = (row['Retailer'] || '').toLowerCase().trim();
        if (retailer === 'bellissimo' || retailer === 'ekwip') return false;
        
        // Exclure SEULEMENT si Cancel = "yes" (garder si vide ou "no")
        const cancel = (row['Cancel'] || '').toLowerCase().trim();
        if (cancel === 'yes') return false;
        
        // ON NE FILTRE PLUS LES RETOURS - on garde tout (yes, no, vide)
        
        return true;
    });
    
    // Nettoyer et regrouper les marketplaces
    allData = allData.map(row => {
        let marketplace = row['Marketplace'] || '';
        
        // Regrouper Amazon
        if (marketplace.toLowerCase().includes('amazon')) {
            marketplace = 'Amazon';
        }
        
        row['Marketplace'] = marketplace;
        return row;
    });
    
    // Exclure les marketplaces non désirées
    allData = allData.filter(row => {
        const marketplace = (row['Marketplace'] || '').toLowerCase().trim();
        return marketplace !== 'ekwip' && marketplace !== 'leboncoin';
    });
    
    filteredData = allData;
    console.log('Données nettoyées:', filteredData.length, 'lignes');
}

// Fonction pour mettre à jour les statistiques
function updateStats() {
    // Total CA (Prix vendu) - SEULEMENT pour les lignes sans retour
    const totalCA = filteredData.reduce((sum, row) => {
        const retour = (row['Retour'] || '').toLowerCase().trim();
        if (retour === 'yes') return sum; // Ne pas compter les retours dans le CA
        
        const prix = parseFloat(row['Prix vendu']?.replace(',', '.')) || 0;
        return sum + prix;
    }, 0);
    
    // Nombre total de commandes (filtré, AVEC retours maintenant)
    const totalCommandes = filteredData.length;
    
    // Taux de retour calculé sur les données filtrées
    const retours = filteredData.filter(row => {
        const retour = (row['Retour'] || '').toLowerCase().trim();
        return retour === 'yes';
    }).length;
    const tauxRetour = totalCommandes > 0 ? (retours / totalCommandes * 100).toFixed(1) : 0;
    
    // Marketplace la plus performante
    const marketplaceCounts = {};
    filteredData.forEach(row => {
        const mp = row['Marketplace'];
        if (mp) {
            marketplaceCounts[mp] = (marketplaceCounts[mp] || 0) + 1;
        }
    });
    
    const topMarketplace = Object.entries(marketplaceCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || '-';
    
    // Afficher les stats
    document.getElementById('totalCA').textContent = totalCA.toLocaleString('fr-FR', {style: 'currency', currency: 'EUR'});
    document.getElementById('totalCommandes').textContent = totalCommandes.toLocaleString('fr-FR');
    document.getElementById('tauxRetour').textContent = tauxRetour + '%';
    document.getElementById('topMarketplace').textContent = topMarketplace;
}

// Fonction pour créer tous les graphiques
function createCharts() {
    createCAParMoisChart();
    createMarketplaceChart();
    createCommandesRetoursChart();
    createTopBrandsChart();
}

// Graphique 1 : CA par mois
function createCAParMoisChart() {
    const ctx = document.getElementById('caParMoisChart');
    
    // Grouper par mois (extraire le numéro du mois de "Month 12" ou "12-2025")
    const dataByMonth = {};
    filteredData.forEach(row => {
        // Ne pas compter les retours dans le CA
        const retour = (row['Retour'] || '').toLowerCase().trim();
        if (retour === 'yes') return;
        
        let monthStr = row['Month number'] || '';
        
        // Extraire le numéro du mois (ex: "Month 12" -> 12, "12-2025" -> 12)
        let monthNum = null;
        if (monthStr.includes('-')) {
            monthNum = parseInt(monthStr.split('-')[0]);
        } else if (monthStr.toLowerCase().includes('month')) {
            monthNum = parseInt(monthStr.replace(/[^0-9]/g, ''));
        } else {
            monthNum = parseInt(monthStr);
        }
        
        if (monthNum && monthNum >= 1 && monthNum <= 12) {
            if (!dataByMonth[monthNum]) {
                dataByMonth[monthNum] = 0;
            }
            const prix = parseFloat(row['Prix vendu']?.replace(',', '.')) || 0;
            dataByMonth[monthNum] += prix;
        }
    });
    
    // Créer les labels de 1 à 12
    const months = [];
    const values = [];
    for (let i = 1; i <= 12; i++) {
        months.push('Mois ' + i);
        values.push(dataByMonth[i] || 0);
    }
    
    // Détruire le graphique existant si présent
    if (charts.caParMois) {
        charts.caParMois.destroy();
    }
    
    charts.caParMois = new Chart(ctx, {
        type: 'line',
        data: {
            labels: months,
            datasets: [{
                label: 'Chiffre d\'Affaires (€)',
                data: values,
                borderColor: '#3b82f6',
                backgroundColor: 'rgba(59, 130, 246, 0.1)',
                borderWidth: 3,
                fill: true,
                tension: 0.4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    display: true,
                    position: 'top',
                    labels: {
                        color: '#f1f5f9',
                        font: {
                            size: 13,
                            weight: '600'
                        }
                    }
                },
                tooltip: {
                    backgroundColor: 'rgba(15, 23, 42, 0.9)',
                    titleColor: '#f1f5f9',
                    bodyColor: '#cbd5e1',
                    borderColor: '#3b82f6',
                    borderWidth: 1,
                    callbacks: {
                        label: function(context) {
                            return context.dataset.label + ': ' + context.parsed.y.toLocaleString('fr-FR', {style: 'currency', currency: 'EUR'});
                        }
                    }
                }
            },
            scales: {
                x: {
                    ticks: {
                        color: '#cbd5e1',
                        font: {
                            size: 12
                        }
                    },
                    grid: {
                        color: 'rgba(255, 255, 255, 0.05)'
                    }
                },
                y: {
                    beginAtZero: true,
                    ticks: {
                        color: '#cbd5e1',
                        font: {
                            size: 12
                        },
                        callback: function(value) {
                            return value.toLocaleString('fr-FR') + '€';
                        }
                    },
                    grid: {
                        color: 'rgba(255, 255, 255, 0.05)'
                    }
                }
            }
        }
    });
}

// Graphique 2 : Répartition par Marketplace
function createMarketplaceChart() {
    const ctx = document.getElementById('marketplaceChart');
    
    // Compter par marketplace
    const marketplaceCounts = {};
    filteredData.forEach(row => {
        const mp = row['Marketplace'];
        if (mp) {
            marketplaceCounts[mp] = (marketplaceCounts[mp] || 0) + 1;
        }
    });
    
    const labels = Object.keys(marketplaceCounts);
    const values = Object.values(marketplaceCounts);
    
    // Détruire le graphique existant si présent
    if (charts.marketplace) {
        charts.marketplace.destroy();
    }
    
    charts.marketplace = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: values,
                backgroundColor: [
                    '#3b82f6',
                    '#10b981',
                    '#f59e0b',
                    '#ef4444',
                    '#8b5cf6',
                    '#ec4899',
                    '#06b6d4',
                    '#f97316'
                ],
                borderWidth: 2,
                borderColor: '#1e293b'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    position: 'right',
                    labels: {
                        color: '#f1f5f9',
                        font: {
                            size: 13,
                            weight: '600'
                        },
                        padding: 15
                    }
                },
                tooltip: {
                    backgroundColor: 'rgba(15, 23, 42, 0.9)',
                    titleColor: '#f1f5f9',
                    bodyColor: '#cbd5e1',
                    borderColor: '#3b82f6',
                    borderWidth: 1,
                    callbacks: {
                        label: function(context) {
                            const total = context.dataset.data.reduce((a, b) => a + b, 0);
                            const percentage = ((context.parsed / total) * 100).toFixed(1);
                            return context.label + ': ' + context.parsed + ' (' + percentage + '%)';
                        }
                    }
                }
            }
        }
    });
}

// Graphique 3 : Commandes vs Retours par mois
function createCommandesRetoursChart() {
    const ctx = document.getElementById('commandesRetoursChart');
    
    // Grouper par mois
    const commandesByMonth = {};
    const retoursByMonth = {};
    
    filteredData.forEach(row => {
        let monthStr = row['Month number'] || '';
        
        // Extraire le numéro du mois
        let monthNum = null;
        if (monthStr.includes('-')) {
            monthNum = parseInt(monthStr.split('-')[0]);
        } else if (monthStr.toLowerCase().includes('month')) {
            monthNum = parseInt(monthStr.replace(/[^0-9]/g, ''));
        } else {
            monthNum = parseInt(monthStr);
        }
        
        if (monthNum && monthNum >= 1 && monthNum <= 12) {
            if (!commandesByMonth[monthNum]) {
                commandesByMonth[monthNum] = 0;
                retoursByMonth[monthNum] = 0;
            }
            
            commandesByMonth[monthNum]++;
            
            // Compter les retours maintenant qu'on les garde dans les données
            const retour = (row['Retour'] || '').toLowerCase().trim();
            if (retour === 'yes') {
                retoursByMonth[monthNum]++;
            }
        }
    });
    
    // Créer les labels de 1 à 12
    const months = [];
    const commandesValues = [];
    const retoursValues = [];
    for (let i = 1; i <= 12; i++) {
        months.push('Mois ' + i);
        commandesValues.push(commandesByMonth[i] || 0);
        retoursValues.push(retoursByMonth[i] || 0);
    }
    
    // Détruire le graphique existant si présent
    if (charts.commandesRetours) {
        charts.commandesRetours.destroy();
    }
    
    charts.commandesRetours = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: months,
            datasets: [
                {
                    label: 'Commandes',
                    data: commandesValues,
                    backgroundColor: '#10b981',
                    borderColor: '#059669',
                    borderWidth: 1
                },
                {
                    label: 'Retours',
                    data: retoursValues,
                    backgroundColor: '#ef4444',
                    borderColor: '#dc2626',
                    borderWidth: 1
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    display: true,
                    position: 'top',
                    labels: {
                        color: '#f1f5f9',
                        font: {
                            size: 13,
                            weight: '600'
                        }
                    }
                },
                tooltip: {
                    backgroundColor: 'rgba(15, 23, 42, 0.9)',
                    titleColor: '#f1f5f9',
                    bodyColor: '#cbd5e1',
                    borderColor: '#3b82f6',
                    borderWidth: 1
                }
            },
            scales: {
                x: {
                    ticks: {
                        color: '#cbd5e1',
                        font: {
                            size: 12
                        }
                    },
                    grid: {
                        color: 'rgba(255, 255, 255, 0.05)'
                    }
                },
                y: {
                    beginAtZero: true,
                    ticks: {
                        stepSize: 1,
                        color: '#cbd5e1',
                        font: {
                            size: 12
                        }
                    },
                    grid: {
                        color: 'rgba(255, 255, 255, 0.05)'
                    }
                }
            }
        }
    });
}

// Graphique 4 : Top 10 Marques
function createTopBrandsChart() {
    const ctx = document.getElementById('topBrandsChart');
    
    // Compter par marque
    const brandCounts = {};
    filteredData.forEach(row => {
        const brand = row['Brand'];
        if (brand && brand.trim() !== '') {
            brandCounts[brand] = (brandCounts[brand] || 0) + 1;
        }
    });
    
    // Trier et prendre le top 10
    const sortedBrands = Object.entries(brandCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10);
    
    const labels = sortedBrands.map(item => item[0]);
    const values = sortedBrands.map(item => item[1]);
    
    // Détruire le graphique existant si présent
    if (charts.topBrands) {
        charts.topBrands.destroy();
    }
    
    charts.topBrands = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'Nombre de ventes',
                data: values,
                backgroundColor: '#3b82f6',
                borderColor: '#2563eb',
                borderWidth: 1
            }]
        },
        options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    backgroundColor: 'rgba(15, 23, 42, 0.9)',
                    titleColor: '#f1f5f9',
                    bodyColor: '#cbd5e1',
                    borderColor: '#3b82f6',
                    borderWidth: 1
                }
            },
            scales: {
                x: {
                    beginAtZero: true,
                    ticks: {
                        stepSize: 1,
                        color: '#cbd5e1',
                        font: {
                            size: 12
                        }
                    },
                    grid: {
                        color: 'rgba(255, 255, 255, 0.05)'
                    }
                },
                y: {
                    ticks: {
                        color: '#cbd5e1',
                        font: {
                            size: 12
                        }
                    },
                    grid: {
                        color: 'rgba(255, 255, 255, 0.05)'
                    }
                }
            }
        }
    });
}

// Fonction pour remplir les filtres
function populateFilters() {
    // Marketplace
    const marketplaces = [...new Set(allData.map(row => row['Marketplace']).filter(m => m))].sort();
    const marketplaceSelect = document.getElementById('marketplaceFilter');
    marketplaces.forEach(mp => {
        const option = document.createElement('option');
        option.value = mp;
        option.textContent = mp;
        marketplaceSelect.appendChild(option);
    });
    
    // Mois
    const months = [...new Set(allData.map(row => row['Month number']).filter(m => m))].sort();
    const monthSelect = document.getElementById('monthFilter');
    months.forEach(month => {
        const option = document.createElement('option');
        option.value = month;
        option.textContent = month;
        monthSelect.appendChild(option);
    });
    
    // Retailer
    const retailers = [...new Set(allData.map(row => row['Retailer']).filter(r => r))].sort();
    const retailerSelect = document.getElementById('retailerFilter');
    retailers.forEach(retailer => {
        const option = document.createElement('option');
        option.value = retailer;
        option.textContent = retailer;
        retailerSelect.appendChild(option);
    });
    
    // Ajouter les événements
    marketplaceSelect.addEventListener('change', applyFilters);
    monthSelect.addEventListener('change', applyFilters);
    retailerSelect.addEventListener('change', applyFilters);
    document.getElementById('resetFilters').addEventListener('click', resetFilters);
}

// Fonction pour appliquer les filtres
function applyFilters() {
    const marketplaceFilter = document.getElementById('marketplaceFilter').value;
    const monthFilter = document.getElementById('monthFilter').value;
    const retailerFilter = document.getElementById('retailerFilter').value;
    
    filteredData = allData.filter(row => {
        let match = true;
        
        if (marketplaceFilter !== 'all' && row['Marketplace'] !== marketplaceFilter) {
            match = false;
        }
        
        if (monthFilter !== 'all' && row['Month number'] !== monthFilter) {
            match = false;
        }
        
        if (retailerFilter !== 'all' && row['Retailer'] !== retailerFilter) {
            match = false;
        }
        
        return match;
    });
    
    console.log('Filtres appliqués:', filteredData.length, 'lignes');
    
    // Mettre à jour les stats et graphiques
    updateStats();
    createCharts();
}

// Fonction pour réinitialiser les filtres
function resetFilters() {
    document.getElementById('marketplaceFilter').value = 'all';
    document.getElementById('monthFilter').value = 'all';
    document.getElementById('retailerFilter').value = 'all';
    
    filteredData = allData;
    
    // Mettre à jour les stats et graphiques
    updateStats();
    createCharts();
}
