package match

import (
	"fmt"
	"sync"
)

const recentUserCount int = 3

type User struct {
	ID       string
	Username string
}

type MatchMaker struct {
	waitingQueue   []User
	activePairs    map[string]User
	recentPartners map[string][]string
	mutex          sync.RWMutex
}

func NewMatchMaker() *MatchMaker {
	return &MatchMaker{
		waitingQueue:   make([]User, 0),
		activePairs:    make(map[string]User),
		recentPartners: make(map[string][]string),
	}
}

func (mm *MatchMaker) canMatch(user1, user2 string) bool {
	// Users cannot match with themselves
	if user1 == user2 {
		return false
	}

	recentList := mm.recentPartners[user1]

	for _, recentUserId := range recentList {
		if recentUserId == user2 {
			return false
		}
	}

	recentList2 := mm.recentPartners[user2]
	for _, recentUserId := range recentList2 {
		if recentUserId == user1 {
			return false
		}
	}

	return true
}

func (mm *MatchMaker) addRecentPartner(user1, user2 string) {
	mm.recentPartners[user1] = append(mm.recentPartners[user1], user2)

	if len(mm.recentPartners[user1]) > recentUserCount {
		mm.recentPartners[user1] = mm.recentPartners[user1][1:]
	}

	mm.recentPartners[user2] = append(mm.recentPartners[user2], user1)
	if len(mm.recentPartners[user2]) > recentUserCount {
		mm.recentPartners[user2] = mm.recentPartners[user2][1:]
	}
}

func (mm *MatchMaker) FindMatch(user User) *User {
	mm.mutex.Lock()
	defer mm.mutex.Unlock()

	// if len(mm.waitingQueue) > 0 {
	// 	partner := mm.waitingQueue[0]
	// 	mm.waitingQueue = mm.waitingQueue[1:]

	// 	mm.activePairs[user.ID] = partner
	// 	mm.activePairs[partner.ID] = user

	// 	fmt.Printf("Matched %s with %s \n", user.Username, partner.Username)
	// 	return &partner
	// }

	for i, potentialPartner := range mm.waitingQueue {

		isMatchPossible := mm.canMatch(user.ID, potentialPartner.ID)

		if isMatchPossible {

			// Remove the user from waiting queue
			mm.waitingQueue = append(mm.waitingQueue[:i], mm.waitingQueue[i+1:]...)

			// Add those users in active pairs
			mm.activePairs[user.ID] = potentialPartner
			mm.activePairs[potentialPartner.ID] = user

			fmt.Printf("Matched %s with %s\n", user.Username, potentialPartner.Username)
			return &potentialPartner
		}
	}

	mm.waitingQueue = append(mm.waitingQueue, user)
	fmt.Printf("%s added to waiting queue\n", user.Username)
	return nil
}

func (mm *MatchMaker) Disconnect(user User) {
	mm.mutex.Lock()
	defer mm.mutex.Unlock()

	// Remove from waiting queue if user is there
	for i, waitingUser := range mm.waitingQueue {
		if waitingUser.ID == user.ID {
			mm.waitingQueue = append(mm.waitingQueue[:i], mm.waitingQueue[i+1:]...)
			fmt.Printf("Removed %s from waiting queue\n", user.Username)
			return
		}
	}

	// Check if user is in an active chat
	partner, exists := mm.activePairs[user.ID]
	if !exists {
		fmt.Printf("User %s was not in any chat\n", user.Username)
		return
	}

	delete(mm.activePairs, user.ID)
	delete(mm.activePairs, partner.ID)

	fmt.Printf("User %s disconnected from %s \n", user.ID, partner.ID)

	mm.waitingQueue = append(mm.waitingQueue, partner)
	fmt.Printf("Added partner %s back in waiting queue\n", partner.ID)
}

func (mm *MatchMaker) FindNewChat(user User) {
	mm.mutex.Lock()
	defer mm.mutex.Unlock()

	partner, exists := mm.activePairs[user.ID]

	if !exists {
		fmt.Printf("User %s was not in any chat\n", user.Username)
		return
	}

	mm.addRecentPartner(user.ID, partner.ID)
	
	delete(mm.activePairs, user.ID)
	delete(mm.activePairs, partner.ID)

	fmt.Printf("User %s disconnected from %s \n", user.ID, partner.ID)

	mm.waitingQueue = append(mm.waitingQueue, user)
	mm.waitingQueue = append(mm.waitingQueue, partner)

	fmt.Printf("Added %s and %s again in waiting queue \n", user.ID, partner.ID)
}

func (mm *MatchMaker) GetPartner(user User) *User {
	mm.mutex.RLock()
	defer mm.mutex.RUnlock()

	partner, exists := mm.activePairs[user.ID]
	if !exists {
		return nil
	}

	return &partner
}

func (mm *MatchMaker) GetCounts() (int, int) {
	mm.mutex.RLock()
	defer mm.mutex.RUnlock()

	waitingCount := len(mm.waitingQueue)
	activePairsCount := len(mm.activePairs) / 2

	return waitingCount, activePairsCount
}
