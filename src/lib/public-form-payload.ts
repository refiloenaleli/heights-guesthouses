export function createReviewSubmission(
  guestHouse: string,
  reviewerName: string,
  rating: number,
  comment: string,
) {
  return {
    guest_house: guestHouse,
    reviewer_name: reviewerName.trim(),
    rating,
    comment: comment.trim(),
  };
}
