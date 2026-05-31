import React, { useState, useEffect } from 'react';
import { Star, X, Loader2, MessageSquare } from 'lucide-react';

const ReviewModal = ({ isOpen, onClose, onSubmit, title = "Submit a Review", submitLoading = false }) => {
    const [rating, setRating] = useState(0);
    const [hoverRating, setHoverRating] = useState(0);
    const [reviewText, setReviewText] = useState('');
    const [error, setError] = useState('');

    useEffect(() => {
        if (isOpen) {
            setRating(0);
            setHoverRating(0);
            setReviewText('');
            setError('');
        }
    }, [isOpen]);

    if (!isOpen) return null;

    const handleSubmit = (e) => {
        e.preventDefault();
        setError('');

        if (rating === 0) {
            setError('Please select a star rating between 1 and 5.');
            return;
        }
        if (!reviewText.trim()) {
            setError('Please write a brief description of your experience.');
            return;
        }

        onSubmit({ rating, reviewText });
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <div 
                className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity duration-300"
                onClick={onClose}
            />

            {/* Modal Box */}
            <div className="relative w-full max-w-md transform overflow-hidden rounded-3xl bg-white p-6 shadow-2xl transition-all duration-300 scale-100 border border-slate-100">
                
                {/* Close Button */}
                <button
                    onClick={onClose}
                    className="absolute right-4 top-4 rounded-full p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700 transition"
                    aria-label="Close dialog"
                >
                    <X className="h-5 w-5" />
                </button>

                <div className="flex flex-col items-center text-center">
                    {/* Header Icon */}
                    <div className="mb-4 rounded-full bg-amber-50 p-3 text-amber-500">
                        <MessageSquare className="h-6 w-6" />
                    </div>

                    <h3 className="text-xl font-bold text-slate-900 mb-1">{title}</h3>
                    <p className="text-sm text-slate-500 mb-6">Your feedback helps improve our services and helps other travelers make better choices.</p>

                    <form onSubmit={handleSubmit} className="w-full text-left space-y-5">
                        
                        {/* Star Selection */}
                        <div className="flex flex-col items-center space-y-2">
                            <span className="text-sm font-semibold text-slate-700">How would you rate your trip?</span>
                            <div className="flex items-center space-x-1.5">
                                {[1, 2, 3, 4, 5].map((star) => (
                                    <button
                                        key={star}
                                        type="button"
                                        onClick={() => setRating(star)}
                                        onMouseEnter={() => setHoverRating(star)}
                                        onMouseLeave={() => setHoverRating(0)}
                                        className="p-1 focus:outline-none transform hover:scale-125 transition"
                                    >
                                        <Star
                                            className={`h-9 w-9 transition-colors ${
                                                star <= (hoverRating || rating)
                                                    ? 'fill-amber-400 text-amber-400'
                                                    : 'text-slate-300'
                                            }`}
                                        />
                                    </button>
                                ))}
                            </div>
                            {rating > 0 && (
                                <span className="text-xs font-bold text-amber-600 uppercase tracking-wider">
                                    {rating === 1 && 'Terrible'}
                                    {rating === 2 && 'Poor'}
                                    {rating === 3 && 'Average'}
                                    {rating === 4 && 'Good'}
                                    {rating === 5 && 'Excellent'}
                                </span>
                            )}
                        </div>

                        {/* Review text */}
                        <div className="space-y-1.5">
                            <label htmlFor="review-text" className="block text-sm font-semibold text-slate-700">
                                Write your review
                            </label>
                            <textarea
                                id="review-text"
                                rows={4}
                                maxLength={500}
                                placeholder="Tell us what you liked or what could be improved..."
                                className="w-full rounded-2xl border border-slate-200 p-3.5 text-sm font-medium text-slate-800 placeholder-slate-400 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none transition"
                                value={reviewText}
                                onChange={(e) => {
                                    setReviewText(e.target.value);
                                    if (error) setError('');
                                }}
                            />
                            <div className="flex justify-between text-xs text-slate-400 font-medium">
                                <span>Be honest and helpful</span>
                                <span>{reviewText.length}/500 chars</span>
                            </div>
                        </div>

                        {error && (
                            <p className="text-center text-xs font-semibold text-red-500 bg-red-50 py-2 px-3 rounded-lg">
                                {error}
                            </p>
                        )}

                        {/* Actions */}
                        <div className="flex gap-3 pt-2">
                            <button
                                type="button"
                                onClick={onClose}
                                disabled={submitLoading}
                                className="flex-1 rounded-xl border border-slate-200 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50 transition"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={submitLoading}
                                className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-200 disabled:opacity-50 transition"
                            >
                                {submitLoading ? (
                                    <>
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                        Submitting...
                                    </>
                                ) : (
                                    'Submit Review'
                                )}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default ReviewModal;
