'use client';

import { useState, useEffect, useRef } from 'react';

type CategorySetting = {
    enabled: boolean;
    threshold: number;
};

type CategorySettings = {
    [key: string]: CategorySetting;
};

const DEFAULT_CATEGORIES: CategorySettings = {
    "sexual": { enabled: true, threshold: 0.5 },
    "sexual/minors": { enabled: true, threshold: 0.5 },
    "harassment": { enabled: true, threshold: 0.5 },
    "harassment/threatening": { enabled: true, threshold: 0.5 },
    "hate": { enabled: true, threshold: 0.5 },
    "hate/threatening": { enabled: true, threshold: 0.5 },
    "illicit": { enabled: true, threshold: 0.5 },
    "illicit/violent": { enabled: true, threshold: 0.5 },
    "self-harm": { enabled: true, threshold: 0.5 },
    "self-harm/intent": { enabled: true, threshold: 0.5 },
    "self-harm/instructions": { enabled: true, threshold: 0.5 },
    "violence": { enabled: true, threshold: 0.5 },
    "violence/graphic": { enabled: true, threshold: 0.5 }
};

export default function Home() {
    const [activeTab, setActiveTab] = useState<'upload' | 'settings'>('upload');
    const [categories, setCategories] = useState<CategorySettings>(DEFAULT_CATEGORIES);
    const [image, setImage] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [results, setResults] = useState<any[]>([]);
    const [flagged, setFlagged] = useState(false);
    const [isDragging, setIsDragging] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFile = (file: File) => {
        if (file.type.startsWith('image/')) {
            const reader = new FileReader();
            reader.onloadend = () => {
                const rawData = reader.result as string;
                processImage(rawData).then(processedData => {
                    setImage(processedData);
                    analyzeImage(processedData);
                });
            };
            reader.readAsDataURL(file);
        }
    };

    const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            handleFile(file);
        }
    };

    const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(true);
    };

    const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
    };

    const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
        const file = e.dataTransfer.files?.[0];
        if (file) {
            handleFile(file);
        }
    };

    const processImage = (base64: string): Promise<string> => {
        return new Promise((resolve) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                let width = img.width;
                let height = img.height;

                const MIN_SIZE = 512;
                if (width < height) {
                    if (width > MIN_SIZE) {
                        height = (height * MIN_SIZE) / width;
                        width = MIN_SIZE;
                    }
                } else {
                    if (height > MIN_SIZE) {
                        width = (width * MIN_SIZE) / height;
                        height = MIN_SIZE;
                    }
                }

                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx?.drawImage(img, 0, 0, width, height);
                resolve(canvas.toDataURL('image/webp', 0.8));
            };
            img.src = base64;
        });
    };

    const analyzeImage = async (imgData: string) => {
        setLoading(true);
        setResults([]);
        try {
            const res = await fetch('/api/moderate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ image: imgData, categories }),
            });
            const data = await res.json();
            if (data.error) throw new Error(data.error);
            setResults(data.customResults);
            setFlagged(data.flagged);
        } catch (err) {
            alert('Error analyzing image: ' + (err as Error).message);
        } finally {
            setLoading(false);
        }
    };

    const updateCategory = (key: string, updates: Partial<CategorySetting>) => {
        setCategories(prev => ({
            ...prev,
            [key]: { ...prev[key], ...updates }
        }));
    };

    // Re-calculate results locally if settings change and results already exist
    useEffect(() => {
        if (results.length > 0) {
            const updatedResults = results.map(res => {
                const setting = categories[res.category];
                return {
                    ...res,
                    threshold: setting.threshold,
                    enabled: setting.enabled,
                    passed: !setting.enabled || res.score < setting.threshold
                };
            });
            setResults(updatedResults);
            setFlagged(updatedResults.some(r => r.enabled && !r.passed));
        }
    }, [categories]);

    return (
        <div className="container">
            <header>
                <h1>Omni Guard</h1>
                <p>AI-Powered Real-time Image Moderation</p>
            </header>

            <div className="tabs">
                <button
                    className={`tab-btn ${activeTab === 'upload' ? 'active' : ''}`}
                    onClick={() => setActiveTab('upload')}
                >
                    Verification
                </button>
                <button
                    className={`tab-btn ${activeTab === 'settings' ? 'active' : ''}`}
                    onClick={() => setActiveTab('settings')}
                >
                    Logic Settings
                </button>
            </div>

            {activeTab === 'upload' ? (
                <div className="card">
                    <input
                        type="file"
                        ref={fileInputRef}
                        onChange={handleImageUpload}
                        accept="image/*"
                        style={{ display: 'none' }}
                    />
                    <div
                        className={`upload-area ${isDragging ? 'dragging' : ''}`}
                        onClick={() => fileInputRef.current?.click()}
                        onDragOver={handleDragOver}
                        onDragLeave={handleDragLeave}
                        onDrop={handleDrop}
                    >
                        {image ? (
                            <img src={image} alt="Preview" style={{ maxWidth: '100%', maxHeight: '400px', borderRadius: '12px' }} />
                        ) : (
                            <div>
                                <p style={{ fontSize: '1.2rem', marginBottom: '8px' }}>Drop an image here or click to upload</p>
                                <p style={{ opacity: 0.5 }}>Validates your content against OpenAI Omni-Moderation</p>
                            </div>
                        )}
                    </div>

                    {loading && (
                        <div style={{ textAlign: 'center', marginTop: '32px' }}>
                            <div className="loading-spinner"></div>
                            <p style={{ marginTop: '12px', color: 'var(--text-secondary)' }}>Analyzing imagery...</p>
                        </div>
                    )}

                    {results.length > 0 && !loading && (
                        <div style={{ marginTop: '40px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                                <h2 style={{ fontSize: '1.5rem' }}>Analysis Results</h2>
                                <div className={`status-badge ${flagged ? 'fail' : 'pass'}`} style={{ fontWeight: 800, fontSize: '1.2rem' }}>
                                    {flagged ? '⚠️ FAILED' : '✅ PASSED'}
                                </div>
                            </div>

                            <div className="results-grid">
                                {results.map((res) => (
                                    <div key={res.category} className="result-item" style={{ opacity: res.enabled ? 1 : 0.4 }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600 }}>
                                            <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>{res.category.toUpperCase()}</span>
                                            <span className={res.passed ? 'pass' : 'fail'}>{res.passed ? 'Pass' : 'Fail'}</span>
                                        </div>
                                        <div style={{ fontSize: '1.2rem', marginTop: '8px' }}>
                                            {(res.score * 100).toFixed(2)}%
                                        </div>
                                        <div className="score-bar-bg">
                                            <div
                                                className="score-bar-fill"
                                                style={{
                                                    width: `${res.score * 100}%`,
                                                    backgroundColor: res.passed ? 'var(--success)' : 'var(--error)'
                                                }}
                                            ></div>
                                        </div>
                                        <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', marginTop: '8px' }}>
                                            Threshold: {(res.threshold * 100).toFixed(0)}% | {res.enabled ? 'Active' : 'Ignored'}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            ) : (
                <div className="card">
                    <div style={{ marginBottom: '24px' }}>
                        <h2 style={{ fontSize: '1.5rem' }}>Category Tuning</h2>
                        <p style={{ color: 'var(--text-secondary)' }}>Modify thresholds and toggle categories in real-time.</p>
                    </div>
                    <div className="settings-list">
                        {Object.keys(categories).map(key => (
                            <div key={key} className="setting-row">
                                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                                    <input
                                        type="checkbox"
                                        checked={categories[key].enabled}
                                        onChange={(e) => updateCategory(key, { enabled: e.target.checked })}
                                        style={{ width: '20px', height: '20px', cursor: 'pointer' }}
                                    />
                                    <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>{key}</span>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                    <span style={{ fontSize: '0.8rem', width: '30px' }}>{(categories[key].threshold * 100).toFixed(0)}%</span>
                                    <input
                                        type="range"
                                        min="0"
                                        max="1"
                                        step="0.01"
                                        value={categories[key].threshold}
                                        onChange={(e) => updateCategory(key, { threshold: parseFloat(e.target.value) })}
                                        disabled={!categories[key].enabled}
                                    />
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )
            }

            <style jsx global>{`
        :root {
          --text-secondary: #a0a0a0;
        }
      `}</style>
        </div >
    );
}
