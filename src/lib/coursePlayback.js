const id = (item) => String(item?.id || item?._id || "");

export function nextAfterCompletion(course, lectureId) {
  const playlist = course?.lecturePlaylist || [];
  const index = playlist.findIndex((item) => id(item) === String(lectureId));
  if (index < 0) return { next: null, reason: "missing" };
  const current = playlist[index];
  const pendingAssignments = (current.assignments || []).some(item => !item.isCompleted);
  const pendingQuizzes = (current.quizzes || []).some(item => !item.isCompleted &&
    !(item.requirePassingScoreToContinue === false && item.lockNextLectureUntilCompleted === false));
  if (pendingAssignments || pendingQuizzes) return { next: null, reason: 'assessment' };
  if (!current.isCompleted) return { next: null, reason: "incomplete" };
  const next = playlist[index + 1];
  if (!next) return { next: null, reason: "last" };
  if (next.isLocked) return { next: null, reason: "locked" };
  return { next, reason: "next" };
}

export function completionQueue() {
  const tasks = new Map();
  return {
    run(key, operation) {
      if (tasks.has(key)) return tasks.get(key).promise;
      const task = { done: false };
      task.promise = Promise.resolve()
        .then(operation)
        .then(
          (result) => {
            task.done = true;
            return result;
          },
          (error) => {
            if (tasks.get(key) === task) tasks.delete(key);
            throw error;
          },
        );
      tasks.set(key, task);
      return task.promise;
    },
    begin(key) {
      if (tasks.get(key)?.done) tasks.delete(key);
    },
    has(key) {
      return tasks.has(key);
    },
    pending(key) {
      return tasks.has(key) && !tasks.get(key).done;
    },
    clear() {
      tasks.clear();
    },
  };
}

export function nativePlayer(element) {
  return {
    getCurrentTime: () => element.currentTime || 0,
    getDuration: () => element.duration || 0,
    getVideoData: () => ({ video_id: "audio-lecture" }),
    isEnded: () => element.ended,
    seekTo: (time) => {
      element.currentTime = time;
    },
    playVideo: () => element.play(),
    pauseVideo: () => element.pause(),
    getVolume: () => element.volume * 100,
  };
}
